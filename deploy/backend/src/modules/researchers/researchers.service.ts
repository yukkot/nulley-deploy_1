import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Researcher } from './entities/researcher.entity';
import { CreateResearcherDto } from './dto/create-researcher.dto';
import { UpdateResearcherAreaDto } from './dto/update-researcher-area.dto';
import { Area } from '../areas/entities/area.entity';
import { PublicationDetail } from '../publication-details/entities/publication-detail.entity';
import { PublicationAuthorship } from '../publication-details/entities/publication-authorship.entity';

@Injectable()
export class ResearchersService {
  constructor(
    @InjectRepository(Researcher)
    private readonly researcherRepository: Repository<Researcher>,
    @InjectRepository(Area)
    private readonly areaRepository: Repository<Area>,
    @InjectRepository(PublicationDetail)
    private readonly publicationRepository: Repository<PublicationDetail>,
    @InjectRepository(PublicationAuthorship)
    private readonly authorshipRepository: Repository<PublicationAuthorship>,
  ) {}

  async create(dto: CreateResearcherDto): Promise<Researcher> {
    const researcher = this.researcherRepository.create(dto);
    return this.researcherRepository.save(researcher);
  }

  findAll(): Promise<Researcher[]> {
    return this.researcherRepository.find({
      relations: ['profiles', 'profiles.platform', 'profiles.publications', 'area'],
      order: { lastName: 'ASC', firstName: 'ASC' },
    });
  }

  async findOne(id: string): Promise<Researcher> {
    const researcher = await this.researcherRepository.findOne({
      where: { id },
      relations: ['profiles', 'profiles.platform', 'profiles.publications', 'area'],
    });
    if (!researcher) {
      throw new NotFoundException(`Researcher ${id} not found`);
    }
    return researcher;
  }

  findByFullName(
    firstName: string,
    lastName: string,
  ): Promise<Researcher | null> {
    return this.researcherRepository
      .createQueryBuilder('r')
      .where('LOWER(r.firstName) = LOWER(:firstName)', { firstName })
      .andWhere('LOWER(r.lastName) = LOWER(:lastName)', { lastName })
      .getOne();
  }

  async updateArea(id: string, dto: UpdateResearcherAreaDto): Promise<Researcher> {
    const researcher = await this.researcherRepository.findOne({ where: { id } });
    if (!researcher) {
      throw new NotFoundException(`Researcher ${id} not found`);
    }
    if (!dto.areaId) {
      researcher.area = null;
      researcher.areaId = null;
      return this.researcherRepository.save(researcher);
    }
    const area = await this.areaRepository.findOne({ where: { id: dto.areaId } });
    if (!area) {
      throw new NotFoundException(`Area ${dto.areaId} not found`);
    }
    researcher.area = area;
    researcher.areaId = area.id;
    return this.researcherRepository.save(researcher);
  }

  async remove(id: string): Promise<{ deleted: boolean; orphanedPublicationsRemoved: number }> {
    const researcher = await this.researcherRepository.findOne({
      where: { id },
      relations: ['profiles'],
    });
    if (!researcher) {
      throw new NotFoundException(`Researcher ${id} not found`);
    }

    const profileIds = (researcher.profiles || []).map((p) => p.id);

    let affectedPublicationIds: string[] = [];
    if (profileIds.length > 0) {
      const authorships = await this.authorshipRepository.find({
        where: profileIds.map((profileId) => ({ profile: { id: profileId } })),
        relations: ['publication'],
      });
      affectedPublicationIds = Array.from(
        new Set(authorships.map((a) => a.publication?.id).filter((v): v is string => !!v)),
      );
    }

    await this.researcherRepository.remove(researcher);

    let orphanedPublicationsRemoved = 0;
    for (const pubId of affectedPublicationIds) {
      const remaining = await this.authorshipRepository.count({
        where: { publication: { id: pubId } },
      });
      if (remaining === 0) {
        await this.publicationRepository.delete(pubId);
        orphanedPublicationsRemoved += 1;
      }
    }

    return { deleted: true, orphanedPublicationsRemoved };
  }
}