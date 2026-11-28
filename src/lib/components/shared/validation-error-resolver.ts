import {Injectable} from '@angular/core';
import {ValidationErrors} from '@angular/forms';

type ValidationMessageResolver = (field: string, error?: unknown) => string;

@Injectable({
  providedIn: 'root'
})
export class ValidationErrorResolver {
  readonly defaultSuccessMessage = 'Ok!';

  private readonly requiredMessagesByField: Record<string, string> = {
    nome: 'Por favor, informe seu nome completo.',
    'nome completo': 'Por favor, informe seu nome completo.',
    'nome do responsavel': 'Por favor, informe o nome do responsável.',
    'nome do filho': 'Por favor, informe o nome do filho.',
    email: 'Por favor, insira um e-mail válido.',
    'e-mail': 'Por favor, insira um e-mail válido.',
    telefone: 'Por favor, digite um número de telefone válido.',
    celular: 'Por favor, digite um número de telefone válido.',
    cpf: 'Por favor, informe seu número de CPF.',
    rg: 'Por favor, digite seu número de RG.',
    'uf de expedicao do rg': 'Por favor, selecione o Estado.',
    cnpj: 'Por favor, digite um CNPJ válido.',
    'data de nascimento': 'Por favor, informe a data de nascimento.',
    'data de nascimento do filho': 'Por favor, informe a data de nascimento do filho.',
    cep: 'Por favor, digite um CEP válido.',
    estado: 'Por favor, selecione um Estado.',
    cidade: 'Por favor, selecione uma cidade.',
    bairro: 'Por favor, informe o bairro.',
    endereco: 'Por favor, informe um endereço válido.',
    logradouro: 'Por favor, informe um endereço válido.',
    numero: 'Número',
    senha: 'Por favor, digite sua senha.',
    'nova senha': 'Por favor, digite uma senha.',
    'confirme sua senha': 'Por favor, confirme sua senha.',
    'confirmar senha': 'Por favor, confirme sua senha.',
    ra: 'Por favor, informe uma matrícula válida.',
    matricula: 'Por favor, informe a matrícula.',
    'informe sua matricula': 'Por favor, informe a matrícula.',
    identificacao: 'Por favor, informe sua identificação.',
    faculdade: 'Por favor, selecione uma Faculdade.',
    'forma de ingresso': 'Por favor, selecione uma opção de ingresso.',
    'periodo de interesse': 'Por favor, selecione um período.',
    'quantidade de colaboradores': 'Por favor, digite um número.',
    'quantidade de colaborares': 'Por favor, digite um número.',
    'quantidade de filiais': 'Por favor, digite um número.',
    unidade: 'Por favor, selecione a unidade.',
    'selecione a unidade': 'Por favor, selecione a unidade.',
    'como ficou sabendo da prova': 'Por favor, selecione uma opção.',
    'qual e a area pretendida': 'Por favor, selecione a área pretendida.',
    'area pretendida': 'Por favor, selecione a área pretendida.',
    'qual e o curso pretendido': 'Por favor, informe o curso pretendido.',
    'curso pretendido': 'Por favor, informe o curso pretendido.',
    'qual e o periodo pretendido': 'Por favor, informe o período pretendido.',
    'periodo pretendido': 'Por favor, informe o período pretendido.',
    'instituicao de ensino': 'Por favor, informe o nome da Instituição de Ensino.',
    'ano de conclusao do ensino medio': 'Por favor, selecione o ano.',
    'periodo em que estudou': 'Por favor, selecione um período.',
    'periodo em que estuda ou': 'Por favor, selecione um período.',
    'periodo em que estuda(ou)': 'Por favor, selecione um período.',
  };

  private readonly patternMessagesByField: Record<string, string> = {
    email: 'Por favor, insira um e-mail válido.',
    'e-mail': 'Por favor, insira um e-mail válido.',
    telefone: 'Por favor, digite um número de telefone válido.',
    celular: 'Por favor, digite um número de telefone válido.',
    cpf: 'Por favor, informe seu número de CPF.',
    cnpj: 'Por favor, digite um CNPJ válido.',
    cep: 'Por favor, digite um CEP válido.',
    endereco: 'Por favor, informe um endereço válido.',
    logradouro: 'Por favor, informe um endereço válido.',
    ra: 'Por favor, informe uma matrícula válida.',
  };

  private readonly messages: Record<string, ValidationMessageResolver | string> = {
    required: (field: string) => this.resolveRequiredMessage(field),
    pattern: (field: string) => this.resolvePatternMessage(field),
    email: () => `Por favor, insira um e-mail válido.`,
    cpfNotValid: () => `O CPF informado não é válido.`,
    emailExist: () => `Este email já está sendo utilizado.`,
    emailValidationFailed: () => `Não foi possível realizar a validação do email.`,
    cpfValidationFailed: () => `Não foi possível realizar a validação do cpf.`,
    cpfExist: () => `Este CPF já está sendo utilizado.`,
    passaporteInvalido: () => `Este passaporte já está sendo utilizado.`,
    passaporteValidationFailed: () => `Não foi possível realizar a validação do passaporte.`,
    cepError: () => `Por favor, digite um CEP válido.`,
    invalidDate: (field: string) => this.resolveInvalidDateMessage(field),
    invalidAgeRange: () => `Por favor, informe uma data que corresponda a uma idade entre 05 e 18 anos.`,
    ageRange: () => `Por favor, informe uma data que corresponda a uma idade entre 05 e 18 anos.`,
    minlength: (field: string, e: any) => `${field} deve ter pelo menos ${e.requiredLength} caracteres.`,
    maxlength: (field: string, e: any) => `${field} deve ter no máximo ${e.requiredLength} caracteres.`,
    matching: (field: string) => `${field} deve ser igual.`,
    cardLength: () => `O número do cartão deve conter 16 dígitos.`,
    brandNotAllowed: () => `A bandeira do cartão não é aceita.`,
    expiryFormat: () => `A validade deve estar no formato MM/AA.`,
    expired: () => `O cartão está vencido.`,
    serverError: (_: string, e: any) => e,
  };

  resolve(field: string, errors: ValidationErrors | null): string {
    if (!errors) return '';
    for (const key of Object.keys(errors)) {
      const resolver = this.messages[key];
      if (resolver) {
        const errorValue = errors[key];
        if (typeof resolver === 'function')
          return resolver(field, errorValue);
        return resolver;
      }
    }
    const first = Object.keys(errors)[0];
    return `${field}: ${first}`;
  }

  resolveSuccess(): string {
    return this.defaultSuccessMessage;
  }

  private resolveRequiredMessage(field: string): string {
    const fieldKey = this.normalizeField(field);
    return this.requiredMessagesByField[fieldKey] ?? `Por favor, informe ${this.formatFieldForFallback(field)}.`;
  }

  private resolvePatternMessage(field: string): string {
    const fieldKey = this.normalizeField(field);
    return this.patternMessagesByField[fieldKey] ?? `${field} tem formato inválido.`;
  }

  private resolveInvalidDateMessage(field: string): string {
    const fieldKey = this.normalizeField(field);
    if (fieldKey.includes('filho')) {
      return 'Por favor, informe a data de nascimento do filho.';
    }
    if (fieldKey.includes('idade')) {
      return 'Por favor, informe uma data que corresponda a uma idade entre 05 e 18 anos.';
    }
    return 'Por favor, informe a data de nascimento.';
  }

  private normalizeField(field: string): string {
    return `${field ?? ''}`
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[“”"']/g, '')
      .replace(/[^a-zA-Z0-9()]+/g, ' ')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  }

  private formatFieldForFallback(field: string): string {
    const value = `${field ?? ''}`.trim();
    if (!value) return 'este campo';
    return value.charAt(0).toLowerCase() + value.slice(1);
  }
}
