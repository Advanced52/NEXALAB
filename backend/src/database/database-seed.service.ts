import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SYSTEM_ROLES } from '../common/constants/roles';
import { CatalogSeedService } from './catalog-seed.service';
import { Role } from './entities/role.entity';

@Injectable()
export class DatabaseSeedService implements OnModuleInit {
  private readonly logger = new Logger(DatabaseSeedService.name);

  constructor(
    @InjectRepository(Role)
    private readonly rolesRepository: Repository<Role>,
    private readonly catalogSeedService: CatalogSeedService,
  ) {}

  async onModuleInit() {
    await this.seedRoles();
    await this.catalogSeedService.seed();
  }

  private async seedRoles() {
    for (const roleDef of SYSTEM_ROLES) {
      const existing = await this.rolesRepository.findOne({
        where: { name: roleDef.name },
      });

      if (!existing) {
        await this.rolesRepository.save(
          this.rolesRepository.create({
            name: roleDef.name,
            description: roleDef.description,
          }),
        );
        this.logger.log(`Rol creado: ${roleDef.name}`);
      }
    }
  }
}
