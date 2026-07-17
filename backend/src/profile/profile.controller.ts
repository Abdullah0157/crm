import { Body, Controller, Get, Patch, Post, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ProfileService } from './profile.service';

@UseGuards(JwtAuthGuard)
@Controller('profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  getProfile(@Request() req: any) {
    return this.profileService.getProfile(req.user);
  }

  @Patch()
  updateProfile(@Request() req: any, @Body() dto: { fullName?: string; phone?: string; profileImage?: string }) {
    return this.profileService.updateProfile(req.user, dto);
  }

  @Post('change-password')
  changePassword(@Request() req: any, @Body() dto: { currentPassword: string; newPassword: string }) {
    return this.profileService.changePassword(req.user, dto);
  }
}
