import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BusinessDivision } from './entities/business-division.entity';
import { Category } from './entities/category.entity';
import { Color } from './entities/color.entity';
import { ProductImage } from './entities/product-image.entity';
import { ProductVariant } from './entities/product-variant.entity';
import { Product } from './entities/product.entity';
import { ServiceEntity } from './entities/service.entity';
import { Setting } from './entities/setting.entity';
import { Size } from './entities/size.entity';
import { ProductType, ServicePriceType } from './enums';

const PLACEHOLDER =
  'https://placehold.co/800x600/0f172a/94a3b8?text=NexaLab';

@Injectable()
export class CatalogSeedService {
  private readonly logger = new Logger(CatalogSeedService.name);

  constructor(
    @InjectRepository(BusinessDivision)
    private readonly divisionsRepository: Repository<BusinessDivision>,
    @InjectRepository(Category)
    private readonly categoriesRepository: Repository<Category>,
    @InjectRepository(Product)
    private readonly productsRepository: Repository<Product>,
    @InjectRepository(ProductImage)
    private readonly imagesRepository: Repository<ProductImage>,
    @InjectRepository(ProductVariant)
    private readonly variantsRepository: Repository<ProductVariant>,
    @InjectRepository(ServiceEntity)
    private readonly servicesRepository: Repository<ServiceEntity>,
    @InjectRepository(Size)
    private readonly sizesRepository: Repository<Size>,
    @InjectRepository(Color)
    private readonly colorsRepository: Repository<Color>,
    @InjectRepository(Setting)
    private readonly settingsRepository: Repository<Setting>,
  ) {}

  async seed() {
    await this.seedSettings();
    await this.seedSizesAndColors();
    await this.seedCatalog();
  }

  private async seedSettings() {
    const existing = await this.settingsRepository.findOne({
      where: { key: 'home.hero' },
    });
    if (existing) {
      const value = existing.value as Record<string, unknown>;
      const headline = 'Tus ideas toman forma con tecnología.';
      const subheadline =
        'Desarrollo de software y páginas web, soporte técnico, electrónica, robótica e impresión 3D. Soluciones para tus proyectos y tu negocio.';
      const ctaLabel = 'Explorar soluciones';
      if (
        value.headline !== headline ||
        value.subheadline !== subheadline ||
        value.ctaLabel !== ctaLabel ||
        value.ctaHref !== '#explora'
      ) {
        await this.settingsRepository.save({
          ...existing,
          value: {
            ...value,
            brand: 'NexaLab',
            headline,
            subheadline,
            ctaLabel,
            ctaHref: '#explora',
          },
        });
      }
      return;
    }

    await this.settingsRepository.save(
      this.settingsRepository.create({
        key: 'home.hero',
        isPublic: true,
        description: 'Contenido del hero de la página principal',
        value: {
          brand: 'NexaLab',
          headline: 'Tus ideas toman forma con tecnología.',
          subheadline:
            'Desarrollo de software y páginas web, soporte técnico, electrónica, robótica e impresión 3D. Soluciones para tus proyectos y tu negocio.',
          ctaLabel: 'Explorar soluciones',
          ctaHref: '#explora',
        },
      }),
    );
    this.logger.log('Setting home.hero creado');
  }

  private async seedSizesAndColors() {
    // Los tamaños y colores se reservan para usos futuros del catálogo.
  }

  private async seedCatalog() {
    const existingCount = await this.divisionsRepository.count();
    if (existingCount > 0) {
      this.logger.log('Catálogo ya existe, seed omitido');
      await this.refreshNexaDivisions();
      return;
    }

    const tech = await this.createDivision({
      name: 'NEXA Tech', slug: 'nexa-tech',
      shortDescription: 'Soporte técnico y electrónica',
      description: 'Soporte técnico y mantenimiento de equipos, con proyectos de electrónica.',
      primaryColor: '#2980B9', sortOrder: 1, seoTitle: 'NexaLab | NEXA Tech',
      seoDescription: 'Soporte técnico, mantenimiento y electrónica de NexaLab.',
      bannerUrl: `${PLACEHOLDER}+Tech`, logoUrl: PLACEHOLDER,
    });
    const robotics = await this.createDivision({
      name: 'NEXA Robotics', slug: 'nexa-robotics',
      shortDescription: 'Robótica, electrónica e impresión 3D',
      description: 'Proyectos de robótica y electrónica, además de servicios de impresión 3D.',
      primaryColor: '#2980B9', sortOrder: 2, seoTitle: 'NexaLab | NEXA Robotics',
      seoDescription: 'Robótica, electrónica e impresión 3D de NexaLab.',
      bannerUrl: `${PLACEHOLDER}+Robotics`, logoUrl: PLACEHOLDER,
    });
    const soft = await this.createDivision({
      name: 'NEXA Soft', slug: 'nexa-soft',
      shortDescription: 'Desarrollo de software y páginas web',
      description: 'Desarrollo de software y páginas web. KASERO y Nexa Guard son productos propios del área de software.',
      primaryColor: '#2980B9', sortOrder: 3, seoTitle: 'NexaLab | NEXA Soft',
      seoDescription: 'Desarrollo de software y páginas web de NexaLab.',
      bannerUrl: `${PLACEHOLDER}+Soft`, logoUrl: PLACEHOLDER,
    });

    const catTech = await this.createCategory(tech.id, 'Soporte y electrónica', 'soporte-electronica', 'Soporte técnico, mantenimiento y proyectos de electrónica');
    const catRobotics = await this.createCategory(robotics.id, 'Robótica e impresión 3D', 'robotica-impresion-3d', 'Proyectos de robótica, electrónica e impresión 3D');
    const catSoftware = await this.createCategory(soft.id, 'Software y páginas web', 'software-web', 'Desarrollo de software y páginas web');

    await this.createService({
      divisionId: soft.id, categoryId: catSoftware.id,
      name: 'Desarrollo de aplicaciones y páginas web', slug: 'desarrollo-aplicaciones-web',
      description: 'Diseño y desarrollo de aplicaciones y sitios web según las necesidades del negocio.',
      priceType: ServicePriceType.QUOTE, durationApprox: 'Según alcance',
      features: ['Análisis de necesidades', 'Desarrollo a medida', 'Acompañamiento técnico'], featured: true,
    });
    await this.createService({
      divisionId: tech.id, categoryId: catTech.id,
      name: 'Soporte técnico y mantenimiento de equipos', slug: 'soporte-mantenimiento-equipos',
      description: 'Soporte técnico y mantenimiento preventivo y correctivo de computadoras y equipos.',
      priceType: ServicePriceType.QUOTE, durationApprox: 'Según alcance',
      features: ['Diagnóstico', 'Mantenimiento preventivo y correctivo', 'Asistencia técnica'], featured: true,
    });
    await this.createService({
      divisionId: robotics.id, categoryId: catRobotics.id,
      name: 'Robótica, electrónica e impresión 3D', slug: 'robotica-electronica-impresion-3d',
      description: 'Proyectos de robótica y electrónica, además de servicios de impresión 3D.',
      priceType: ServicePriceType.QUOTE, durationApprox: 'Según alcance',
      features: ['Robótica', 'Electrónica', 'Impresión 3D'], featured: true,
    });

    this.logger.log('Catálogo de servicios NexaLab sembrado');
  }

  private async refreshNexaDivisions() {
    const definitions = [
      {
        slug: 'nexa-tech', name: 'NEXA Tech',
        shortDescription: 'Soporte técnico y electrónica',
        description: 'Soporte técnico y mantenimiento de equipos, con proyectos de electrónica.',
        seoTitle: 'NexaLab | NEXA Tech',
        seoDescription: 'Soporte técnico, mantenimiento y electrónica de NexaLab.',
        sortOrder: 1,
      },
      {
        slug: 'nexa-robotics', name: 'NEXA Robotics',
        shortDescription: 'Robótica, electrónica e impresión 3D',
        description: 'Proyectos de robótica y electrónica, además de servicios de impresión 3D.',
        seoTitle: 'NexaLab | NEXA Robotics',
        seoDescription: 'Robótica, electrónica e impresión 3D de NexaLab.',
        sortOrder: 2,
      },
      {
        slug: 'nexa-soft', name: 'NEXA Soft',
        shortDescription: 'Desarrollo de software y páginas web',
        description: 'Desarrollo de software y páginas web. KASERO y Nexa Guard son productos propios del área de software.',
        seoTitle: 'NexaLab | NEXA Soft',
        seoDescription: 'Desarrollo de software y páginas web de NexaLab.',
        sortOrder: 3,
      },
    ];
    for (const definition of definitions) {
      const division = await this.divisionsRepository.findOne({
        where: { slug: definition.slug },
      });
      if (division) {
        await this.divisionsRepository.save({
          ...division,
          ...definition,
          primaryColor: '#2980B9',
          isActive: true,
        });
      } else {
        await this.createDivision({
          ...definition,
          logoUrl: PLACEHOLDER,
          bannerUrl: `${PLACEHOLDER}+${definition.name.replace(' ', '')}`,
          primaryColor: '#2980B9',
          isActive: true,
        });
      }
    }
    for (const slug of [
      'nexa-street',
      'nexa-3d',
      'desarrollo-software',
      'soporte-tecnico',
      'servidores-monitoreo',
      'productos-digitales',
    ]) {
      const legacy = await this.divisionsRepository.findOne({ where: { slug } });
      if (!legacy?.isActive) continue;
      await this.divisionsRepository.save({ ...legacy, isActive: false });
      await this.categoriesRepository.update(
        { divisionId: legacy.id },
        { isActive: false },
      );
      await this.productsRepository.update(
        { divisionId: legacy.id },
        { isActive: false, isFeatured: false },
      );
      await this.servicesRepository.update(
        { divisionId: legacy.id },
        { isActive: false, isFeatured: false },
      );
    }
  }
  private async createDivision(
    data: Partial<BusinessDivision> & {
      name: string;
      slug: string;
    },
  ) {
    return this.divisionsRepository.save(
      this.divisionsRepository.create({
        ...data,
        isActive: true,
        description: data.description ?? null,
        shortDescription: data.shortDescription ?? null,
        logoUrl: data.logoUrl ?? PLACEHOLDER,
        bannerUrl: data.bannerUrl ?? PLACEHOLDER,
        primaryColor: data.primaryColor ?? null,
        sortOrder: data.sortOrder ?? 0,
        seoTitle: data.seoTitle ?? null,
        seoDescription: data.seoDescription ?? null,
        ogImage: data.ogImage ?? PLACEHOLDER,
      }),
    );
  }

  private async createCategory(
    divisionId: string,
    name: string,
    slug: string,
    description: string,
  ) {
    return this.categoriesRepository.save(
      this.categoriesRepository.create({
        divisionId,
        name,
        slug,
        description,
        imageUrl: PLACEHOLDER,
        isActive: true,
        sortOrder: 0,
      }),
    );
  }

  private async createProduct(data: {
    divisionId: string;
    categoryId: string;
    name: string;
    slug: string;
    shortDescription: string;
    description: string;
    price: string;
    compareAtPrice?: string;
    sku: string;
    stock: number;
    featured?: boolean;
  }) {
    const product = await this.productsRepository.save(
      this.productsRepository.create({
        divisionId: data.divisionId,
        categoryId: data.categoryId,
        type: ProductType.PHYSICAL,
        name: data.name,
        slug: data.slug,
        shortDescription: data.shortDescription,
        description: data.description,
        price: data.price,
        compareAtPrice: data.compareAtPrice ?? null,
        sku: data.sku,
        stock: data.stock,
        isActive: true,
        isFeatured: data.featured ?? false,
        seoTitle: `NexaLab | ${data.name}`,
        seoDescription: data.shortDescription,
      }),
    );

    await this.imagesRepository.save(
      this.imagesRepository.create({
        productId: product.id,
        url: PLACEHOLDER,
        alt: data.name,
        isPrimary: true,
        sortOrder: 0,
      }),
    );

    return product;
  }

  private async createService(data: {
    divisionId: string;
    categoryId: string;
    name: string;
    slug: string;
    description: string;
    priceType: ServicePriceType;
    price?: string;
    durationApprox: string;
    features: string[];
    featured?: boolean;
  }) {
    return this.servicesRepository.save(
      this.servicesRepository.create({
        divisionId: data.divisionId,
        categoryId: data.categoryId,
        name: data.name,
        slug: data.slug,
        description: data.description,
        imageUrl: PLACEHOLDER,
        priceType: data.priceType,
        price: data.price ?? null,
        durationApprox: data.durationApprox,
        features: data.features,
        isActive: true,
        isFeatured: data.featured ?? false,
        seoTitle: `NexaLab | ${data.name}`,
        seoDescription: data.description.slice(0, 160),
      }),
    );
  }

  private async seedTeeVariants(productId: string) {
    const sizeM = await this.sizesRepository.findOne({ where: { name: 'M' } });
    const sizeL = await this.sizesRepository.findOne({ where: { name: 'L' } });
    const black = await this.colorsRepository.findOne({
      where: { name: 'Negro' },
    });
    const white = await this.colorsRepository.findOne({
      where: { name: 'Blanco' },
    });

    const combos = [
      { size: sizeM, color: black, sku: 'NS-YQC-M-BLK' },
      { size: sizeM, color: white, sku: 'NS-YQC-M-WHT' },
      { size: sizeL, color: black, sku: 'NS-YQC-L-BLK' },
      { size: sizeL, color: white, sku: 'NS-YQC-L-WHT' },
    ];

    for (const combo of combos) {
      if (!combo.size || !combo.color) continue;
      await this.variantsRepository.save(
        this.variantsRepository.create({
          productId,
          sku: combo.sku,
          stock: 10,
          sizeId: combo.size.id,
          colorId: combo.color.id,
          isActive: true,
        }),
      );
    }
  }
}
