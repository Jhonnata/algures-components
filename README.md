# @algures/components

Biblioteca de componentes standalone para Angular 21.

## Desenvolvimento

```bash
npm install
npm run build
```

O pacote gerado fica em `dist/algures-components`.

## Instalar diretamente do GitHub

Cada versão consumível deve ter uma tag Git correspondente. Depois de publicar a tag
`v0.2.0` no GitHub, instale no projeto Angular consumidor com:

```bash
npm install github:Jhonnata/algures-components#v0.2.0
```

O script `prepare` compila a biblioteca durante a instalação; os metadados do pacote
apontam para os arquivos gerados em `dist/algures-components`.

Para lançar uma nova versão, atualize o campo `version` do `package.json`, faça commit
e publique uma tag correspondente (por exemplo, `v0.2.1`). Uma GitHub Release pode ser
criada a partir dessa tag, mas a instalação por URL Git precisa apenas da tag.

## Componentes incluídos

Input, select-box, datepicker, aside/custom-aside, botões, card, alertas, list-group,
modal, paginação, select-search, sort, tabs e toggle-switch.

O datepicker é a extração de `grid-table`; input e select-box vêm do pacote
`form-controls`, incluindo as máscaras e a busca de texto emitida pelo select.

As pastas MFA, reCAPTCHA, theme-switcher e aside-tabs foram preservadas na árvore
de origem, mas ainda não fazem parte da API exportada: dependem de serviços,
configurações ou credenciais específicos da aplicação Nifty. Precisam de adaptação
para serem publicadas como componentes independentes.

`algAside` é conectado a um elemento `<aside>` existente. `<alg-custom-aside>`
renderiza um painel lateral próprio e usa o serviço `AsideService` para abrir/fechar
portais de componentes ou templates nos alvos `main` e `custom`.

```ts
import {AsideService, EAsideCustomSize} from '@algures/components';

readonly aside = inject(AsideService);

openDetails(): void {
  this.aside.open(DetailsComponent, {
    target: 'custom',
    title: 'Detalhes',
    size: EAsideCustomSize.w65,
  });
}
```

No template do layout, importe e inclua `<aside algAside></aside>` e
`<alg-custom-aside />` nos `imports` do componente.

## Convenções

- Seletores públicos usam o prefixo `alg-` (diretivas de atributo: `algButton`, `algSort`).
- O pacote público é `@algures/components`.
- Componentes usam Angular standalone e podem ser importados diretamente nos `imports` do consumidor.
