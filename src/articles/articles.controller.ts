import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ArticlesService } from './articles.service';
import { UsersService } from '../users/users.service';

@ApiTags('feed')
@ApiBearerAuth('access-token')
@Controller('feed')
export class ArticlesController {
  constructor(
    private readonly articlesService: ArticlesService,
    private readonly usersService: UsersService,
  ) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  async getFeed(
    @Req() req: Request,
    @Query('limit') limit = 20,
    @Query('offset') offset = 0,
  ) {
    const userId = (req as any).user?.sub as string;
    const user = await this.usersService.findById(userId);
    if (!user?.selectedTopics?.length) {
      return { articles: [], total: 0, limit: +limit, offset: +offset };
    }

    const { articles, total } = await this.articlesService.findByTopics(
      user.selectedTopics,
      +limit,
      +offset,
    );

    return { articles, total, limit: +limit, offset: +offset };
  }
}
