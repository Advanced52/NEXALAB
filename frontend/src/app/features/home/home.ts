import {
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Meta, Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { Division } from '../../core/models/api.models';
import {
  CatalogService,
  HomeHero,
} from '../../core/services/catalog.service';

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomePage implements OnInit {
  private readonly catalog = inject(CatalogService);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly destroyRef = inject(DestroyRef);

  loading = signal(true);
  error = signal<string | null>(null);
  hero = signal<HomeHero>({
    brand: 'NexaLab',
    headline: 'Tecnología que impulsa tu negocio.',
    subheadline:
      'Desarrollamos aplicaciones y páginas web, brindamos soporte técnico y monitoreamos servidores.',
    ctaLabel: 'Ver catálogo',
    ctaHref: '/tienda',
  });
  divisions = signal<Division[]>([]);
  activeSlide = signal(0);
  carouselPaused = signal(false);

  private carouselTimer: ReturnType<typeof setInterval> | null = null;

  ngOnInit() {
    this.title.setTitle('NexaLab | Ideas · Tecnología · Soluciones');
    this.meta.updateTag({
      name: 'description',
      content:
        'NexaLab desarrolla aplicaciones, páginas web y soluciones digitales. Soporte técnico, mantenimiento e integración y monitoreo de servidores.',
    });

    this.destroyRef.onDestroy(() => this.stopCarousel());

    forkJoin({
      hero: this.catalog.getHomeHero(),
      divisions: this.catalog.getDivisions(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ hero, divisions }) => {
          this.hero.set(hero);
          this.divisions.set(divisions);
          this.loading.set(false);
          this.startCarousel();
        },
        error: () => {
          this.error.set(
            'No se pudo conectar con la API. Verifica que el backend esté en marcha.',
          );
          this.loading.set(false);
        },
      });
  }

  slideImage(division: Division): string {
    return (
      division.heroImageUrl ||
      division.bannerUrl ||
      division.logoUrl ||
      'assets/brand/icon.png'
    );
  }

  selectSlide(index: number) {
    const total = this.divisions().length;
    if (!total) return;
    this.activeSlide.set(((index % total) + total) % total);
  }

  nextSlide() {
    this.selectSlide(this.activeSlide() + 1);
  }

  prevSlide() {
    this.selectSlide(this.activeSlide() - 1);
  }

  pauseCarousel() {
    this.carouselPaused.set(true);
  }

  resumeCarousel() {
    this.carouselPaused.set(false);
  }

  private startCarousel() {
    this.stopCarousel();
    if (this.divisions().length < 2) return;

    this.carouselTimer = setInterval(() => {
      if (!this.carouselPaused()) {
        this.nextSlide();
      }
    }, 4500);
  }

  private stopCarousel() {
    if (this.carouselTimer) {
      clearInterval(this.carouselTimer);
      this.carouselTimer = null;
    }
  }
}
