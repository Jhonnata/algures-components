const BLOCKED = 'script,style,iframe,frame,object,embed,link,meta,base,form';

/**
 * Tira do HTML o que executa código (scripts, `on…`, endereços `javascript:`), mantendo a formatação.
 * O texto é lido em um documento inerte: nada é carregado nem executado durante a limpeza.
 */
export function stripActiveContent(html: string): string {
  const body = new DOMParser().parseFromString(html, 'text/html').body;
  body.querySelectorAll(BLOCKED).forEach(element => element.remove());
  body.querySelectorAll('*').forEach(element => {
    for (const {name, value} of Array.from(element.attributes)) {
      const script = /^(javascript|vbscript|data:text\/html)/i.test(value.replace(/[\u0000- ]/g, ''));
      if (name.startsWith('on') || name === 'srcdoc' || script) element.removeAttribute(name);
    }
  });
  return body.innerHTML;
}
