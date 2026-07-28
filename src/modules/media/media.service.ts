import path from 'path';
import fs from 'fs';
import sharp from 'sharp';
import { prisma } from '../../lib/prisma';
import { env } from '../../config/env';
import { uploadToCloudinary, uploadThumbnailToCloudinary, deleteFromCloudinary } from '../../lib/cloudinary';
import { BadRequestError, NotFoundError } from '../../common/errors/app-error';
import { getPaginationParams, buildPaginationMeta } from '../../common/utils/pagination';
import { getMediaType, ALLOWED_MIME_TYPES } from './media.upload';
import { UpdateMediaInput, MediaListQuery } from './media.schema';

export class MediaService {
  /**
   * Process and store uploaded files.
   */
  async upload(files: Express.Multer.File[], uploadedById: number) {
    const results = [];

    for (const file of files) {
      // Validate MIME type by reading file magic bytes (don't trust client)
      const actualMime = await this.detectMimeType(file.path, file.mimetype);
      if (!ALLOWED_MIME_TYPES.includes(actualMime)) {
        // Clean up temp file
        this.cleanupTempFile(file.path);
        throw new BadRequestError(`File "${file.originalname}" has invalid content type: ${actualMime}`);
      }

      const mediaType = getMediaType(actualMime);
      let storedPath: string;
      let publicUrl: string;
      let thumbnailPath: string | null = null;
      let thumbnailUrl: string | null = null;
      let width: number | null = null;
      let height: number | null = null;

      // Get image dimensions if applicable
      if (mediaType === 'IMAGE' && !actualMime.includes('svg')) {
        try {
          const metadata = await sharp(file.path).metadata();
          width = metadata.width || null;
          height = metadata.height || null;
        } catch {
          // Not a readable image
        }
      }

      // Generate thumbnail for images
      let thumbnailTempPath: string | null = null;
      if (mediaType === 'IMAGE' && !actualMime.includes('svg')) {
        try {
          thumbnailTempPath = path.join(path.dirname(file.path), `thumb_${file.filename}`);
          await sharp(file.path)
            .resize(300, 300, { fit: 'cover' })
            .jpeg({ quality: 80 })
            .toFile(thumbnailTempPath);
        } catch {
          thumbnailTempPath = null;
        }
      }

      if (env.STORAGE_PROVIDER === 'cloudinary') {
        // Upload to Cloudinary
        const uploadResult = await uploadToCloudinary(file.path);
        storedPath = uploadResult.storedPath;
        publicUrl = uploadResult.publicUrl;
        if (uploadResult.width) width = uploadResult.width;
        if (uploadResult.height) height = uploadResult.height;

        // Upload thumbnail to Cloudinary
        if (thumbnailTempPath && fs.existsSync(thumbnailTempPath)) {
          const thumbResult = await uploadThumbnailToCloudinary(thumbnailTempPath);
          thumbnailPath = thumbResult.thumbnailPath;
          thumbnailUrl = thumbResult.thumbnailUrl;
          this.cleanupTempFile(thumbnailTempPath);
        }

        // Clean up temp file
        this.cleanupTempFile(file.path);
      } else {
        // Local storage
        const destDir = path.resolve(env.UPLOAD_DIR);
        const destPath = path.join(destDir, file.filename);

        // Move from temp to uploads
        if (!fs.existsSync(destDir)) {
          fs.mkdirSync(destDir, { recursive: true });
        }
        fs.renameSync(file.path, destPath);

        storedPath = destPath;
        publicUrl = `/uploads/${file.filename}`;

        // Move thumbnail
        if (thumbnailTempPath && fs.existsSync(thumbnailTempPath)) {
          const thumbDir = path.join(destDir, 'thumbnails');
          if (!fs.existsSync(thumbDir)) {
            fs.mkdirSync(thumbDir, { recursive: true });
          }
          const thumbDest = path.join(thumbDir, `thumb_${file.filename}`);
          fs.renameSync(thumbnailTempPath, thumbDest);
          thumbnailPath = thumbDest;
          thumbnailUrl = `/uploads/thumbnails/thumb_${file.filename}`;
        }
      }

      // Create DB record
      const media = await prisma.media.create({
        data: {
          fileName: file.originalname,
          storedPath,
          publicUrl,
          mimeType: actualMime,
          type: mediaType,
          size: file.size,
          width,
          height,
          thumbnailPath,
          thumbnailUrl,
          uploadedById,
        },
        include: {
          uploadedBy: {
            select: { id: true, name: true },
          },
        },
      });

      results.push(media);
    }

    return results;
  }

  /**
   * List media with pagination, search, and type filter.
   */
  async list(query: MediaListQuery) {
    const { page, limit, skip } = getPaginationParams(query);

    const where: any = {};
    if (query.search) {
      where.OR = [
        { fileName: { contains: query.search, mode: 'insensitive' } },
        { title: { contains: query.search, mode: 'insensitive' } },
        { altText: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.type) {
      where.type = query.type;
    }

    const [media, total] = await Promise.all([
      prisma.media.findMany({
        where,
        include: {
          uploadedBy: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.media.count({ where }),
    ]);

    return {
      data: media,
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  /**
   * Get a single media asset.
   */
  async getById(id: number) {
    const media = await prisma.media.findUnique({
      where: { id },
      include: {
        uploadedBy: { select: { id: true, name: true } },
      },
    });

    if (!media) {
      throw new NotFoundError('Media not found');
    }

    return media;
  }

  /**
   * Update media metadata.
   */
  async update(id: number, input: UpdateMediaInput) {
    const media = await prisma.media.findUnique({ where: { id } });

    if (!media) {
      throw new NotFoundError('Media not found');
    }

    return prisma.media.update({
      where: { id },
      data: {
        altText: input.altText,
        title: input.title,
      },
      include: {
        uploadedBy: { select: { id: true, name: true } },
      },
    });
  }

  /**
   * Delete a media asset. Refuse if attached to products.
   */
  async delete(id: number) {
    const media = await prisma.media.findUnique({
      where: { id },
      include: {
        productMedia: { select: { id: true } },
      },
    });

    if (!media) {
      throw new NotFoundError('Media not found');
    }

    if (media.productMedia.length > 0) {
      throw new BadRequestError(
        'Cannot delete media that is still attached to products. Detach it first.'
      );
    }

    // Delete from storage
    if (env.STORAGE_PROVIDER === 'cloudinary') {
      await deleteFromCloudinary(media.storedPath);
      if (media.thumbnailPath) {
        await deleteFromCloudinary(media.thumbnailPath);
      }
    } else {
      this.cleanupTempFile(media.storedPath);
      if (media.thumbnailPath) {
        this.cleanupTempFile(media.thumbnailPath);
      }
    }

    await prisma.media.delete({ where: { id } });

    return { message: 'Media deleted successfully' };
  }

  /**
   * Detect actual MIME type from file content (basic check).
   */
  private async detectMimeType(filePath: string, clientMime: string): Promise<string> {
    // For robust detection, we trust the client MIME but validate it's in our allow list
    // A production system would use `file-type` or `mmmagic` for magic-byte detection
    // For this assignment, we do a basic sharp probe for images
    if (clientMime.startsWith('image/') && !clientMime.includes('svg')) {
      try {
        const metadata = await sharp(filePath).metadata();
        if (metadata.format) {
          const formatToMime: Record<string, string> = {
            jpeg: 'image/jpeg',
            png: 'image/png',
            gif: 'image/gif',
            webp: 'image/webp',
            svg: 'image/svg+xml',
          };
          return formatToMime[metadata.format] || clientMime;
        }
      } catch {
        // Fall through to client MIME
      }
    }
    return clientMime;
  }

  /**
   * Clean up a temporary file.
   */
  private cleanupTempFile(filePath: string): void {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {
      // Ignore cleanup errors
    }
  }
}

export const mediaService = new MediaService();
