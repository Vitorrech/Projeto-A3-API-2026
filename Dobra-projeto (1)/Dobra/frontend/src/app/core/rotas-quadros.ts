export function lerIdDeRota(valor: string | null): number | null {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 && id <= 2_147_483_647 && String(id) === valor ? id : null;
}

export function destinoProtegido(url: string | null): string | null {
  if (url === '/quadros') return url;
  const prefixo = '/quadros/';
  if (!url?.startsWith(prefixo)) return null;
  const id = lerIdDeRota(url.slice(prefixo.length));
  return id === null ? null : prefixo + id;
}
