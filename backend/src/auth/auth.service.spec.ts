import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service.js';
import { User } from './schemas/user.schema.js';

describe('AuthService', () => {
  it('throws ConflictException when registering an existing email', async () => {
    const execMock = vi.fn().mockResolvedValue({ _id: 'u1', email: 'a@b.com' });
    const leanMock = vi.fn().mockReturnValue({ exec: execMock });
    const findOneMock = vi.fn().mockReturnValue({ lean: leanMock });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: getModelToken(User.name),
          useValue: { findOne: findOneMock },
        },
        {
          provide: JwtService,
          useValue: { signAsync: vi.fn() },
        },
      ],
    }).compile();

    const service = module.get<AuthService>(AuthService);

    await expect(
      service.register({
        email: 'A@B.com',
        password: 'password123',
        fullName: 'Test User',
        phone: '0901234567',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(findOneMock).toHaveBeenCalledWith({ email: 'a@b.com' });
  });

  it('returns tokens and user info when login credentials are valid', async () => {
    const passwordHash = await bcrypt.hash('secret123', 4);
    const execMock = vi.fn().mockResolvedValue({
      _id: 'user_123',
      email: 'owner@swiftletcare.vn',
      fullName: 'Owner',
      passwordHash,
    });
    const findOneMock = vi.fn().mockReturnValue({ exec: execMock });
    const signAsyncMock = vi
      .fn()
      .mockResolvedValueOnce('access_tok')
      .mockResolvedValueOnce('refresh_tok');

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: getModelToken(User.name),
          useValue: { findOne: findOneMock },
        },
        {
          provide: JwtService,
          useValue: { signAsync: signAsyncMock },
        },
      ],
    }).compile();

    const service = module.get<AuthService>(AuthService);
    const result = await service.login({
      email: 'owner@swiftletcare.vn',
      password: 'secret123',
    });

    expect(result).toEqual({
      accessToken: 'access_tok',
      refreshToken: 'refresh_tok',
      user: {
        id: 'user_123',
        email: 'owner@swiftletcare.vn',
        fullName: 'Owner',
      },
    });
  });

  it('throws UnauthorizedException when password is incorrect', async () => {
    const passwordHash = await bcrypt.hash('secret123', 4);
    const execMock = vi.fn().mockResolvedValue({
      _id: 'user_123',
      email: 'owner@swiftletcare.vn',
      fullName: 'Owner',
      passwordHash,
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: getModelToken(User.name),
          useValue: { findOne: vi.fn().mockReturnValue({ exec: execMock }) },
        },
        {
          provide: JwtService,
          useValue: { signAsync: vi.fn() },
        },
      ],
    }).compile();

    const service = module.get<AuthService>(AuthService);
    await expect(
      service.login({
        email: 'owner@swiftletcare.vn',
        password: 'wrong-password',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
