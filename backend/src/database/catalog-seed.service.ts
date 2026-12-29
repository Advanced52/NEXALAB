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
      if (typeof value.subheadline === 'string' && /moda|ropa|prenda|vestimenta/i.test(value.subheadline)) {
        await this.settingsRepository.save({
          ...existing,
          value: {
            ...value,
            brand: 'NexaLab',
            headline: 'Tecnología que impulsa tu negocio.',
            subheadline: 'Desarrollamos aplicaciones y páginas web, brindamos soporte técnico y monitoreamos servidores.',
            ctaLabel: 'Conoce los servicios',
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
          headline: 'Tecnología que impulsa tu negocio.',
          subheadline:
            'Desarrollamos aplicaciones y páginas web, brindamos soporte técnico y monitoreamos servidores.',
          ctaLabel: 'Conoce los servicios',
          ctaHref: '#divisiones',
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
      return;
    }

    const tech = await this.createDivision({
      name: 'Desarrollo de software', slug: 'desarrollo-software',
      shortDescription: 'Aplicaciones y páginas web a medida',
      description: 'Diseño y desarrollo de aplicaciones y sitios web adaptados a las necesidades de cada negocio.',
      primaryColor: '#2980B9', sortOrder: 1, seoTitle: 'NexaLab | Desarrollo de software',
      seoDescription: 'Aplicaciones y páginas web desarrolladas por NexaLab.',
      bannerUrl: `${PLACEHOLDER}+Software`, logoUrl: PLACEHOLDER,
    });
    const support = await this.createDivision({
      name: 'Soporte técnico', slug: 'soporte-tecnico',
      shortDescription: 'Mantenimiento de equipos y asistencia técnica',
      description: 'Soporte técnico y mantenimiento de computadoras y equipos.',
      primaryColor: '#2980B9', sortOrder: 2, seoTitle: 'NexaLab | Soporte técnico',
      seoDescription: 'Soporte técnico y mantenimiento de equipos NexaLab.',
      bannerUrl: `${PLACEHOLDER}+Soporte`, logoUrl: PLACEHOLDER,
    });
    const servers = await this.createDivision({
      name: 'Servidores y monitoreo', slug: 'servidores-monitoreo',
      shortDescription: 'Integración y monitoreo de servidores y servicios',
      description: 'Integración, administración y monitoreo de servidores y servicios digitales.',
      primaryColor: '#2980B9', sortOrder: 3, seoTitle: 'NexaLab | Servidores y monitoreo',
      seoDescription: 'Integración y monitoreo de servidores y servicios NexaLab.',
      bannerUrl: `${PLACEHOLDER}+Servidores`, logoUrl: PLACEHOLDER,
    });
    const products = await this.createDivision({
      name: 'Productos digitales', slug: 'productos-digitales',
      shortDescription: 'Herramientas digitales para negocios',
      description: 'Productos digitales de NexaLab para la gestión de negocios y el monitoreo de servicios.',
      primaryColor: '#2980B9', sortOrder: 4, seoTitle: 'NexaLab | Productos digitales',
      seoDescription: 'KASERO y Nexa Guard, productos digitales de NexaLab.',
      bannerUrl: `${PLACEHOLDER}+Productos`, logoUrl: PLACEHOLDER,
    });

    const catSoftware = await this.createCategory(tech.id, 'Desarrollo web', 'desarrollo-web', 'Aplicaciones y páginas web a medida');
    const catSoporte = await this.createCategory(support.id, 'Soporte y mantenimiento', 'soporte-mantenimiento', 'Asistencia técnica y mantenimiento de equipos');
    const catServidores = await this.createCategory(servers.id, 'Servidores', 'servidores', 'Integración y monitoreo de servidores y servicios');
    const catProductos = await this.createCategory(products.id, 'Productos digitales', 'productos-digitales', 'Soluciones digitales de NexaLab');

    await this.createService({
      divisionId: tech.id, categoryId: catSoftware.id,
      name: 'Desarrollo de aplicaciones y páginas web', slug: 'desarrollo-aplicaciones-web',
      description: 'Diseño y desarrollo de aplicaciones y sitios web según las necesidades del negocio.',
      priceType: ServicePriceType.QUOTE, durationApprox: 'Según alcance',
      features: ['Análisis de necesidades', 'Desarrollo a medida', 'Acompañamiento técnico'], featured: true,
    });
    await this.createService({
      divisionId: support.id, categoryId: catSoporte.id,
      name: 'Soporte técnico y mantenimiento de equipos', slug: 'soporte-mantenimiento-equipos',
      description: 'Soporte técnico y mantenimiento preventivo y correctivo de computadoras y equipos.',
      priceType: ServicePriceType.QUOTE, durationApprox: 'Según alcance',
      features: ['Diagnóstico', 'Mantenimiento preventivo y correctivo', 'Asistencia técnica'], featured: true,
    });
    await this.createService({
      divisionId: servers.id, categoryId: catServidores.id,
      name: 'Integración y monitoreo de servidores', slug: 'integracion-monitoreo-servidores',
      description: 'Integración y monitoreo de servidores y servicios digitales.',
      priceType: ServicePriceType.QUOTE, durationApprox: 'Según alcance',
      features: ['Integración de servicios', 'Monitoreo', 'Acompañamiento técnico'], featured: true,
    });

    this.logger.log('Catálogo de servicios NexaLab sembrado');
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
