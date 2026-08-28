import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ResearcherProfile } from './entities/researcher-profile.entity';
import { Platform } from '../platforms/entities/platform.entity';
import { CreateResearcherProfileDto } from './dto/create-researcher-profile.dto';
import { hasValidOrcidChecksum, normalizeOrcidId } from './orcid-id.util';

@Injectable()
export class ResearcherProfilesService {
  constructor(
    @InjectRepository(ResearcherProfile)
    private readonly profileRepository: Repository<ResearcherProfile>,
    @InjectRepository(Platform)
    private readonly platformRepository: Repository<Platform>,
  ) {}

  async create(dto: CreateResearcherProfileDto): Promise<ResearcherProfile> {
    const externalId = await this.normalizeExternalId(
      dto.platformId,
      dto.externalId,
    );

    const existing = await this.profileRepository.findOne({
      where: {
        platform: { id: dto.platformId },
        externalId,
      },
      relations: ['researcher'],
    });
    if (existing) {
      throw new ConflictException(
        `This external ID is already linked to another researcher on this platform (${existing.researcher?.id ?? 'unknown'})`,
      );
    }
    const profile = this.profileRepository.create({
      externalId,
      researcher: { id: dto.researcherId } as any,
      platform: { id: dto.platformId } as any,
      addedManually: true,
    });
    return this.profileRepository.save(profile);
  }

  /**
   * Un perfil ORCID se convierte en un enlace publico (https://orcid.org/<iD>)
   * en la ficha del investigador, asi que se guarda canonizado y se rechaza
   * lo que no puede ser un iD real. Las demas plataformas se guardan tal cual:
   * los IDs de WOS y Scopus no tienen un formato unico verificable.
   */
  private async normalizeExternalId(
    platformId: string,
    externalId: string,
  ): Promise<string> {
    const platform = await this.platformRepository.findOne({
      where: { id: platformId },
    });
    if (!platform) {
      throw new NotFoundException(`Platform ${platformId} not found`);
    }
    if (platform.code.toUpperCase() !== 'ORCID') {
      return externalId.trim();
    }

    const normalized = normalizeOrcidId(externalId);
    if (!normalized) {
      throw new BadRequestException(
        `"${externalId}" is not a valid ORCID iD. Expected the form ` +
          `0000-0002-1825-0097 (the full orcid.org URL also works).`,
      );
    }
    if (!hasValidOrcidChecksum(normalized)) {
      throw new BadRequestException(
        `ORCID iD ${normalized} has the right shape but fails its check digit, ` +
          `so it cannot exist. Check for a typo.`,
      );
    }
    return normalized;
  }

  async findOrCreate(params: {
    researcherId: string;
    platformId: string;
    externalId: string;
  }): Promise<ResearcherProfile> {

    const existing = await this.profileRepository.findOne({
      where: {
        researcher: { id: params.researcherId },
        platform: { id: params.platformId },
        externalId: params.externalId,
      },
      relations: ['researcher', 'platform'],
    });
    if (existing) {
      return existing;
    }
    const created = this.profileRepository.create({
      externalId: params.externalId,
      researcher: { id: params.researcherId } as any,
      platform: { id: params.platformId } as any,
    });
    return this.profileRepository.save(created);
  }

  findAll(): Promise<ResearcherProfile[]> {
    return this.profileRepository.find({
      relations: ['researcher', 'platform', 'publications'],
    });
  }

  async remove(id: string): Promise<{ deleted: boolean }> {
    const profile = await this.profileRepository.findOne({
      where: { id },
      relations: ['platform'],
    });
    if (!profile) {
      throw new NotFoundException(`Profile ${id} not found`);
    }
    if (!profile.addedManually) {
      throw new BadRequestException(
        'Only manually added profiles can be deleted. Profiles imported from Excel cannot be removed here.',
      );
    }
    await this.profileRepository.remove(profile);
    return { deleted: true };
  }
}