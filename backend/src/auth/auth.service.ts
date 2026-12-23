import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { JwtPayload } from './interfaces/jwt-payload.interface.js';
import { User, UserDocument } from './schemas/user.schema.js';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    fullName: string;
  };
}

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<UserProfile> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.userModel.findOne({ email }).lean().exec();
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const created = await new this.userModel({
      email,
      passwordHash,
      fullName: dto.fullName.trim(),
      phone: dto.phone.trim(),
    }).save();

    return {
      id: String(created._id),
      email: created.email,
      fullName: created.fullName,
      phone: created.phone,
    };
  }

  async login(dto: LoginDto): Promise<LoginResponse> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.userModel.findOne({ email }).exec();
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const userId = String(user._id);
    const payload: JwtPayload = {
      sub: userId,
      email: user.email,
      fullName: user.fullName,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload),
      this.jwtService.signAsync(payload, { expiresIn: '7d' }),
    ]);

    return {
      accessToken,
      refreshToken,
      user: {
        id: userId,
        email: user.email,
        fullName: user.fullName,
      },
    };
  }

  async getProfile(userId: string): Promise<UserProfile> {
    const user = await this.userModel
      .findById(userId)
      .select('-passwordHash')
      .lean()
      .exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      id: String(user._id),
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
    };
  }
}
