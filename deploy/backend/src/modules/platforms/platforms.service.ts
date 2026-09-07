import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Platform } from './entities/platform.entity';

@Injectable()
export class PlatformsService implements OnModuleInit {
  private static readonly DEFAULT_PLATFORMS: Array<{ code: string; name: string; urlTemplate: string | null }> = [
    { code: 'WOS', name: 'Web of Science', urlTemplate: 'https://www.webofscience.com/wos/author/record/{id}' },
    { code: 'SCOPUS', name: 'Scopus', urlTemplate: 'https://www.scopus.com/authid/detail.uri?authorId={id}' },
    { code: 'ORCID', name: 'ORCID', urlTemplate: 'https://orcid.org/{id}' },
    { code: 'GSCHOLAR', name: 'Google Scholar', urlTemplate: 'https://scholar.google.com/citations?user={id}' },
  ];

  constructor(
    @InjectRepository(Platform)
    private readonly platformRepository: Repository<Platform>,
  ) {}

  async onModuleInit(): Promise<void> {
    for (const platform of PlatformsService.DEFAULT_PLATFORMS) {
      const exists = await this.platformRepository.findOne({
        where: { code: platform.code },
      });
      if (!exists) {
        await this.platformRepository.save(
          this.platformRepository.create(platform),
        );
      } else if (!exists.urlTemplate && platform.urlTemplate) {
        exists.urlTemplate = platform.urlTemplate;
        await this.platformRepository.save(exists);
      }
    }
  }

  findAll(): Promise<Platform[]> {
    return this.platformRepository.find({ order: { name: 'ASC' } });
  }

  async findByCode(code: string): Promise<Platform> {
    const platform = await this.platformRepository.findOne({ where: { code } });
    if (!platform) {
      throw new NotFoundException(`Platform with code ${code} not found`);
    }
    return platform;
  }
}