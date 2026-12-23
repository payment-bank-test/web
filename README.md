# web

Interfaz de la tienda: React, Redux Toolkit y Vite, pensada primero para móvil. El contrato está en [`contracts`](https://github.com/payment-bank-test/contracts).

## Ejecutar

Requisitos: Node 24.9+ y pnpm 11.

```sh
pnpm install
pnpm dev                    # http://localhost:5173
```

## Calidad

| Comando         | Qué hace                                                |
| --------------- | ------------------------------------------------------- |
| `pnpm test`     | Jest con cobertura; falla por debajo del 80 %           |
| `pnpm check`    | Formato, lint, tipos, pruebas y build (lo mismo que CI) |
| `pnpm security` | gitleaks, osv-scanner y semgrep (necesita Docker)       |

## Estructura

```text
src/
  app/        arranque y store de Redux
  features/   una carpeta por parte del flujo
```
