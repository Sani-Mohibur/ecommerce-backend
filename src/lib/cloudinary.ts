import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { env } from '../../config/env';

// Configure Cloudinary
if (env.STORAGE_PROVIDER === 'cloudinary') {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  });
}

export interface CloudinaryUploadResult {
  publicUrl: string;
  storedPath: string;
  width?: number;
  height?: number;
}

/**
 * Upload a file to Cloudinary.
 */
export async function uploadToCloudinary(
  filePath: string,
  folder: string = 'ecommerce'
): Promise<CloudinaryUploadResult> {
  const result: UploadApiResponse = await cloudinary.uploader.upload(filePath, {
    folder,
    resource_type: 'auto',
  });

  return {
    publicUrl: result.secure_url,
    storedPath: result.public_id,
    width: result.width,
    height: result.height,
  };
}

/**
 * Upload a thumbnail to Cloudinary.
 */
export async function uploadThumbnailToCloudinary(
  filePath: string,
  folder: string = 'ecommerce/thumbnails'
): Promise<{ thumbnailUrl: string; thumbnailPath: string }> {
  const result: UploadApiResponse = await cloudinary.uploader.upload(filePath, {
    folder,
    resource_type: 'image',
    transformation: [
      { width: 300, height: 300, crop: 'fill', quality: 'auto' },
    ],
  });

  return {
    thumbnailUrl: result.secure_url,
    thumbnailPath: result.public_id,
  };
}

/**
 * Delete a file from Cloudinary.
 */
export async function deleteFromCloudinary(publicId: string): Promise<void> {
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (error) {
    // Log but don't throw — we still want to clean up the DB record
    console.error(`Failed to delete from Cloudinary: ${publicId}`, error);
  }
}

export { cloudinary };
