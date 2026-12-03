# @algures/components

Biblioteca de componentes standalone para Angular 22.3.

## Desenvolvimento

```bash
npm install
npm run build
```

O pacote gerado fica em `dist/algures-components`.

## Instalar diretamente do GitHub

Cada versão consumível deve ter uma tag Git correspondente. Depois de publicar a tag
`v0.2.3` no GitHub, instale no projeto Angular consumidor com:

```bash
npm install github:Jhonnata/algures-components#v0.2.3
```

O script `prepare` compila a biblioteca durante a instalação; os metadados do pacote
apontam para os arquivos gerados em `dist/algures-components`.

Para lançar uma nova versão, atualize o campo `version` do `package.json`, faça commit
e publique uma tag correspondente (por exemplo, `v0.2.3`). Uma GitHub Release pode ser
criada a partir dessa tag, mas a instalação por URL Git precisa apenas da tag.

## Publicar no npm via GitHub Actions

O workflow `.github/workflows/publish-npm.yml` publica o pacote no registry público
do npm quando uma tag `v*` é enviada. Configure um secret de repositório chamado
`NPM_TOKEN` com um token npm que tenha permissão de publicação para `@algures/components`.
Depois, atualize a versão no `package.json`, faça commit e envie uma tag igual à versão:

```bash
git tag v0.2.3
git push origin v0.2.3
```

O workflow verifica se a tag corresponde ao campo `version`, instala dependências,
builda a biblioteca e publica com provenance. Depois da publicação, instale pelo npm:

```bash
npm install @algures/components
```

Para instalar especificamente esta versão:

```bash
npm install @algures/components@0.2.3
```

## Componentes incluídos

Input, select-box, datepicker, aside/custom-aside, botões e grupos de botões, card,
alertas, list-group, modal, paginação, scroll-to-top, select-search, sort, tabs,
toggle-switch e diretivas de máscara.

O datepicker é a extração de `grid-table`; input e select-box vêm do pacote
`form-controls`, incluindo as máscaras e a busca de texto emitida pelo select.

## Exemplo: select-box

Importe `SelectBox` e `FormsModule` no componente standalone. Por padrão, o
select-box usa `id` como valor e `text` como texto exibido; ajuste esses campos
com `field-value` e `field-text` quando seus objetos tiverem outra estrutura.

```ts
import {Component} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {SelectBox} from '@algures/components';

@Component({
  standalone: true,
  imports: [FormsModule, SelectBox],
  template: `
    <alg-select-box
      label="Cidade"
      [data]="cidades"
      [(ngModel)]="cidadeId"
      field-value="id"
      field-text="nome"
      placeholder="Selecione uma cidade"
    />

    <p>ID selecionado: {{ cidadeId }}</p>
  `,
})
export class MeuComponente {
  cidadeId: number | null = null;

  cidades = [
    {id: 1, nome: 'Lisboa'},
    {id: 2, nome: 'Porto'},
    {id: 3, nome: 'Coimbra'},
  ];
}
```

Para seleção múltipla, adicione `multiple`; o valor associado será uma lista.
Adicione `store-object` se preferir que o modelo receba os objetos completos:

```html
<alg-select-box
  label="Cidades"
  [data]="cidades"
  [(ngModel)]="cidadesSelecionadas"
  field-value="id"
  field-text="nome"
  multiple
  store-object
/>
```

Com formulários reativos, importe `ReactiveFormsModule` e use
`[formControl]` ou `formControlName`. Para carregar opções de uma API, use
`[endpoint]` e configure `provideHttpClient()` nos providers da aplicação.

## Exemplos dos componentes

Os componentes são standalone: importe no `imports` do componente que os utiliza.

### Input

```ts
import {InputComponent} from '@algures/components';
import {ReactiveFormsModule, FormControl} from '@angular/forms';

// No @Component: imports: [InputComponent, ReactiveFormsModule]
nome = new FormControl('');
```

```html
<alg-input label="Nome" placeholder="Seu nome" [formControl]="nome" />
<alg-input label="CPF" mask="000.000.000-00" [formControl]="cpf" />
```

`alg-input` aceita `formControl`/`formControlName`; a máscara mantém no modelo
apenas os caracteres digitados, sem os separadores.

### Datepicker

```html
<alg-datepicker [(value)]="dataSelecionada" placeholder="Data de nascimento" />
<alg-datepicker mode="range" [(rangeStart)]="inicio" [(rangeEnd)]="fim" />
```

```ts
import {AlguresDatepickerComponent} from '@algures/components';

// No @Component: imports: [AlguresDatepickerComponent]
dataSelecionada: Date | null = null;
inicio: Date | null = null;
fim: Date | null = null;
```

### Botão e grupo de botões

```html
<button type="button" alg-button color="primary" (click)="salvar()">Salvar</button>
<button type="button" alg-button color="danger" outline>Excluir</button>

<alg-button-groups>
  <button type="button" alg-button>Dia</button>
  <button type="button" alg-button>Semana</button>
</alg-button-groups>
```

Importe `ButtonComponent` e `ButtonGroupsComponent`.

### Card

```html
<alg-card title="Perfil" header>
  <div alg-toolbar-start toolbar-start>Informações da conta</div>
  <div alg-toolbar-end toolbar-end>
    <button type="button" alg-button size="sm">Editar</button>
  </div>
  <div alg-card-body card-body>Conteúdo do card.</div>
</alg-card>
```

Importe `CardComponent`, `CardBodyDirective`, `ToolbarStartDirective`,
`ToolbarEndDirective` e, se usar botões, `ButtonComponent`.

### Alerta de erro

```html
<alg-error-alert [error]="erroDaApi" fallbackMessage="Não foi possível salvar." />
```

Importe `ErrorAlertComponent`. O componente normaliza erros de API e permite
personalizar a mensagem alternativa.

### List group

```ts
import {ListGroupComponent} from '@algures/components';

// No @Component: imports: [ListGroupComponent]
atalhos = [
  {item: 'inicio', text: 'Início'},
  {item: 'avisos', text: 'Avisos', badge: {text: '3', color: 'primary'}},
];
```

```html
<alg-list-group [items]="atalhos" pointer />
```

### Modal

O modal é aberto pelo serviço `Dialog` do Angular CDK. Passe o componente que
será exibido no corpo e as opções visuais em `config`:

```ts
import {Injector, inject} from '@angular/core';
import {Dialog} from '@angular/cdk/dialog';
import {ModalComponent} from '@algures/components';

private readonly dialog = inject(Dialog);
private readonly injector = inject(Injector);

abrirModal(): void {
  this.dialog.open(ModalComponent, {
    data: {
      component: ConteudoModalComponent,
      injector: this.injector,
      config: {title: 'Confirmação', dialogClasses: ['modal-dialog']},
    },
  });
}
```

### Paginação

```html
<alg-pagination
  [(page)]="pagina"
  [total-items]="total"
  [items-per-page]="10"
  (pageChanged)="carregarPagina($event)"
/>
```

Importe `AlguresPaginationComponent`. O evento `pageChanged` fornece `page` e
`itemsPerPage`.

### Scroll para o topo

```html
<alg-scroll-to-top />
```

Importe `ScrollToTopComponent`. O botão rola a página suavemente até o topo.

### Select com busca

```html
<alg-select-search
  label="Usuário"
  [data]="usuarios"
  optionLabel="nome"
  optionValue="id"
  [(ngModel)]="usuarioId"
  (selectionChange)="usuarioId = $event"
/>
```

Importe `SelectSearch` e `FormsModule` (ou use `formControlName` com
`ReactiveFormsModule`). Cada item precisa ter os campos indicados em
`optionLabel` e `optionValue`.

### Ordenação

```html
<table algSort (algSortChange)="ordenar($event)">
  <th alg-sort-header="nome">Nome</th>
  <th alg-sort-header="data">Data</th>
</table>
```

Importe `NySort` e `SortHeader`. O evento emite `{active, direction}`, sendo
`direction` `asc`, `desc` ou vazio.

### Tabs

```html
<alg-tabs [(active)]="abaAtiva">
  <alg-tab-item label="Resumo">Conteúdo do resumo</alg-tab-item>
  <alg-tab-item label="Atividade">Conteúdo da atividade</alg-tab-item>
</alg-tabs>
```

Importe `Tabs` e `TabItem`. `active` é o índice da aba selecionada.

### Toggle switch

```html
<alg-toggle-switch label="Receber notificações" [(checked)]="notificacoes" />
```

Importe `ToggleSwitchComponent`. Também pode ser ligado a um formulário com
`ngModel` ou `formControlName`.

### Diretivas utilitárias

```html
<!-- Máscara: o FormControl recebe o valor sem pontuação -->
<input alguresMask="000.000.000-00" [formControl]="cpf" />

<!-- Máscara de moeda -->
<input alguresCurrencyMask [formControl]="valor" />

<!-- Alterna fullscreen no elemento correspondente -->
<button alg-toggler data-alg-target=".painel" data-alg-toggler="fullscreen">
  Alternar tela cheia
</button>

<!-- Pipe para renderizar HTML confiável -->
<div [innerHTML]="descricao | safeHtml"></div>
```

Importe `AlguresMaskDirective`, `AlguresCurrencyMaskDirective`,
`TogglerDirective` e `SafeHtmlPipe`, conforme os recursos usados. O modo do
`alg-toggler` também aceita `fullpage`, `dismiss` e `class`.

As pastas MFA, reCAPTCHA, theme-switcher e aside-tabs foram preservadas na árvore
de origem, mas ainda não fazem parte da API exportada: dependem de serviços,
configurações ou credenciais específicos da aplicação Nifty. Precisam de adaptação
para serem publicadas como componentes independentes.

`algAside` é conectado a um elemento `<aside>` existente. `<alg-custom-aside>`
renderiza um painel lateral próprio e usa o serviço `AsideService` para abrir/fechar
portais de componentes ou templates nos alvos `main` e `custom`.
O seletor público é `<alg-custom-aside>` (não `<nifty-custom-aside>`).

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
