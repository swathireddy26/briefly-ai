import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { CONFIG } from './config';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { TopicsModule } from './topics/topics.module';
import { ArticlesModule } from './articles/articles.module';
import { SchedulerModule } from './scheduler/scheduler.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: CONFIG.DB_HOST,
      port: CONFIG.DB_PORT,
      username: CONFIG.DB_USER,
      password: CONFIG.DB_PASSWORD,
      database: CONFIG.DB_NAME,
      autoLoadEntities: true,
      synchronize: CONFIG.DB_SYNCHRONIZE,
      ssl: CONFIG.DB_SSL ? { rejectUnauthorized: false } : false,
    }),
    UsersModule,
    AuthModule,
    TopicsModule,
    ArticlesModule,
    SchedulerModule,
  ],
})
export class AppModule {}
