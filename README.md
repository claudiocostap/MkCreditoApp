# MkCreditoApp

This project uses [Angular](https://angular.dev/) and Angular CLI 22.

## Funcionalidades

- Painel geral com indicadores de clientes, propostas aprovadas e parcelas vencidas.
- Gestão de parcelas com registro de pagamentos, emissão de boletos demonstrativos e visão de inadimplência.
- Central de Boletos (`/boletos`) para emissão avulsa ou vinculada a parcelas, com layout FEBRABAN (Recibo do Pagador + Ficha de Compensação), linha digitável (47 dígitos), código de barras Intercalado 2 de 5 (SVG), impressão/PDF e payload JSON pronto para integração com Mercado Pago ou Pagar.me via backend.
- Relatórios de crédito, clientes e recebimentos com filtros e exportação CSV.
- Exportação PDF pela opção “Salvar como PDF” da janela de impressão do navegador.

Os dados desta versão são mocks locais em memória. Para emissão bancária registrada com baixa automática via webhook, conecte o payload gerado a um backend seguro (ex.: `src/server.ts`) com as credenciais do Mercado Pago ou Pagar.me.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Karma](https://karma-runner.github.io) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
