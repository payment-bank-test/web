# web

Interfaz de la tienda: React, Redux Toolkit y Vite, pensada primero para móvil. El contrato está en [`contracts`](https://github.com/payment-bank-test/contracts).

## Desplegado

| Qué                     | Dirección                                           |
| ----------------------- | --------------------------------------------------- |
| Tienda                  | <https://d1cgnn4sv3ibz2.cloudfront.net>             |
| API                     | <https://d1yuvdrewdegqi.cloudfront.net/v1/products> |
| Documentación de la API | <https://d39bz24p8ynysa.cloudfront.net>             |

## Ejecutar

Requisitos: Node 24.9+ y pnpm 11.

```sh
pnpm install
cp .env.example .env.local  # URL y llave pública de la pasarela
pnpm dev                    # http://localhost:5173
```

## Calidad

| Comando         | Qué hace                                                    |
| --------------- | ----------------------------------------------------------- |
| `pnpm test`     | Jest con cobertura; falla por debajo del 80 %               |
| `pnpm check`    | Formato, lint, tipos, pruebas y build (lo mismo que CI)     |
| `pnpm e2e`      | Recorrido en Chromium, Firefox y WebKit, móvil y escritorio |
| `pnpm security` | gitleaks, osv-scanner y semgrep (necesita Docker)           |

Cobertura el 26/12/2026 (71 pruebas): sentencias 96.58 %, ramas 87.31 %, funciones 94.63 %, líneas 97.99 %.

Lighthouse (móvil, portada desplegada, 26/12/2026, mediana de 5): rendimiento 92, accesibilidad 100, buenas prácticas
100 y SEO 100.

## Estructura

```text
src/
  app/        arranque y store de Redux
  features/   una carpeta por parte del flujo
```
