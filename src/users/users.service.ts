import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity';
import { TopicsService } from 'src/topics/topics.service';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    private readonly topicsService: TopicsService,
  ) {}

  findById(id: string) {
    return this.usersRepo.findOne({ where: { id } });
  }

  findByEmail(email: string) {
    return this.usersRepo.findOne({ where: { email } });
  }

  async createUser(params: { email: string; passwordHash: string }) {
    const user = this.usersRepo.create({
      email: params.email.toLowerCase(),
      passwordHash: params.passwordHash,
      selectedTopics: [],
    });
    return await this.usersRepo.save(user);
  }

  async setSelectedTopics(userId: string, topics: string[]): Promise<User> {
    // Normalize once
    const normalizedTopics = [
      ...new Set(topics.map((t) => t.trim()).filter(Boolean)),
    ];

    // Load user once and enforce existence
    const user = await this.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Early return if nothing to change
    if (normalizedTopics.length === 0) {
      return user;
    }

    // Validate against available topics
    const availableTopics = new Set(this.topicsService.listAvailableTopics());
    const invalidTopics = normalizedTopics.filter(
      (t) => !availableTopics.has(t),
    );

    if (invalidTopics.length > 0) {
      throw new BadRequestException(
        `Invalid topics: ${invalidTopics.join(', ')}`,
      );
    }

    // Skip DB write if selection hasn't changed
    const current = new Set(user.selectedTopics);
    const incoming = new Set(normalizedTopics);
    const unchanged =
      current.size === incoming.size &&
      normalizedTopics.every((t) => current.has(t));
    if (unchanged) return user;

    return this.usersRepo.save({ ...user, selectedTopics: normalizedTopics });
  }
}
