import { Body, Controller, Get, Put, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { UpdateTopicsDto } from './dto/update-topics.dto';

@ApiTags('users')
@ApiBearerAuth('access-token')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@Req() req: Request) {
    const userId = (req as any).user?.sub as string | undefined;
    if (!userId) return null;
    const user = await this.usersService.findById(userId);
    if (!user) return null;
    const { passwordHash, ...safe } = user;
    return safe;
  }

  @Put('me/topics')
  @UseGuards(JwtAuthGuard)
  async setMyTopics(@Req() req: Request, @Body() dto: UpdateTopicsDto) {
    const userId = (req as any).user?.sub as string | undefined;
    if (!userId) return null;
    const user = await this.usersService.setSelectedTopics(userId, dto.topics);
    if (!user) return null;
    const { passwordHash, ...safe } = user;
    return safe;
  }
}
