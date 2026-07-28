import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { prisma } from '../../lib/prisma';
import { env } from '../../config/env';
import { UnauthorizedError } from '../../common/errors/app-error';
import { LoginInput } from './auth.schema';

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

interface SessionData {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  gender: string | null;
  avatar: string | null;
  isActive: boolean;
  role: {
    id: number;
    name: string;
  };
  permissions: string[];
}

export class AuthService {
  /**
   * Login: verify credentials, issue tokens.
   * Same error for wrong email or wrong password — never reveals which.
   */
  async login(input: LoginInput): Promise<TokenPair & { user: SessionData }> {
    const user = await prisma.user.findUnique({
      where: { email: input.email },
      include: {
        role: {
          include: {
            permissions: {
              include: {
                permission: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    if (!user.isActive) {
      throw new UnauthorizedError('Account is inactive');
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const tokens = await this.generateTokens(user.id, user.email, user.roleId);

    // Store hashed refresh token
    const hashedRefreshToken = await bcrypt.hash(tokens.refreshToken, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { refreshToken: hashedRefreshToken },
    });

    const permissions = user.role.permissions.map((rp) => rp.permission.name);

    return {
      ...tokens,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        gender: user.gender,
        avatar: user.avatar,
        isActive: user.isActive,
        role: {
          id: user.role.id,
          name: user.role.name,
        },
        permissions,
      },
    };
  }

  /**
   * Refresh: exchange a valid refresh token for new tokens (rotation).
   */
  async refresh(refreshToken: string): Promise<TokenPair> {
    // Decode the refresh token to get user id
    let decoded: { id: number; email: string; roleId: number };
    try {
      decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as typeof decoded;
    } catch {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    // Find the user
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true, email: true, roleId: true, isActive: true, refreshToken: true },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedError('Account is inactive or does not exist');
    }

    if (!user.refreshToken) {
      throw new UnauthorizedError('No active session. Please login again');
    }

    // Compare the provided refresh token with the stored hash
    const isValid = await bcrypt.compare(refreshToken, user.refreshToken);
    if (!isValid) {
      // Possible token reuse — revoke all sessions for safety
      await prisma.user.update({
        where: { id: user.id },
        data: { refreshToken: null },
      });
      throw new UnauthorizedError('Refresh token has been revoked');
    }

    // Rotate: issue new tokens
    const tokens = await this.generateTokens(user.id, user.email, user.roleId);

    // Store new hashed refresh token
    const hashedRefreshToken = await bcrypt.hash(tokens.refreshToken, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { refreshToken: hashedRefreshToken },
    });

    return tokens;
  }

  /**
   * Logout: revoke the refresh token server-side.
   */
  async logout(refreshToken: string): Promise<void> {
    let decoded: { id: number };
    try {
      decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as typeof decoded;
    } catch {
      // Even if token is expired, try to extract user id
      try {
        decoded = jwt.decode(refreshToken) as typeof decoded;
        if (!decoded?.id) return;
      } catch {
        return; // Invalid token format, nothing to revoke
      }
    }

    await prisma.user.update({
      where: { id: decoded.id },
      data: { refreshToken: null },
    }).catch(() => {
      // User might not exist, that's fine
    });
  }

  /**
   * Get session: return current user with role and flat permission list.
   */
  async getSession(userId: number): Promise<SessionData> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        role: {
          include: {
            permissions: {
              include: {
                permission: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    if (!user.isActive) {
      throw new UnauthorizedError('Account is inactive');
    }

    const permissions = user.role.permissions.map((rp) => rp.permission.name);

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      gender: user.gender,
      avatar: user.avatar,
      isActive: user.isActive,
      role: {
        id: user.role.id,
        name: user.role.name,
      },
      permissions,
    };
  }

  /**
   * Generate access + refresh token pair.
   */
  private async generateTokens(userId: number, email: string, roleId: number): Promise<TokenPair> {
    const payload = { id: userId, email, roleId };

    const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, {
      expiresIn: env.JWT_ACCESS_EXPIRY as any,
    });

    const refreshToken = jwt.sign(payload, env.JWT_REFRESH_SECRET, {
      expiresIn: env.JWT_REFRESH_EXPIRY as any,
    });

    return { accessToken, refreshToken };
  }
}

export const authService = new AuthService();
