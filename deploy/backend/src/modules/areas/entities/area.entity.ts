import {
  Column, CreateDateColumn, Entity, OneToMany,
  PrimaryGeneratedColumn, UpdateDateColumn, Unique,
} from 'typeorm';
import { Researcher } from '../../researchers/entities/researcher.entity';

@Entity({ name: 'areas' })
@Unique(['name'])
export class Area {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 160 })
  name: string;

  @OneToMany(() => Researcher, (researcher) => researcher.area)
  researchers: Researcher[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}