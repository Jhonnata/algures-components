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
`v0.1.0` no GitHub, instale no projeto Angular consumidor com:

```bash
npm install github:Jhonnata/algures-components#v0.1.0
```

O script `prepare` compila a biblioteca durante a instalação; os metadados do pacote
apontam para os arquivos gerados em `dist/algures-components`.

Para lançar uma nova versão, atualize o campo `version` do `package.json`, faça commit
e publique uma tag correspondente (por exemplo, `v0.1.1`). Uma GitHub Release pode ser
criada a partir dessa tag, mas a instalação por URL Git precisa apenas da tag.

## Componentes incluídos

Input, select-box, datepicker, botões, card, alertas, list-group, modal, paginação,
select-search, sort, tabs e toggle-switch.

O datepicker é a extração de `grid-table`; input e select-box vêm do pacote
`form-controls`, incluindo as máscaras e a busca de texto emitida pelo select.

As pastas MFA, reCAPTCHA, theme-switcher e aside-tabs foram preservadas na árvore
de origem, mas ainda não fazem parte da API exportada: dependem de serviços,
configurações ou credenciais específicos da aplicação Nifty. Precisam de adaptação
para serem publicadas como componentes independentes.

## Convenções

- Seletores públicos usam o prefixo `alg-` (diretivas de atributo: `algButton`, `algSort`).
- O pacote público é `@algures/components`.
- Componentes usam Angular standalone e podem ser importados diretamente nos `imports` do consumidor.
