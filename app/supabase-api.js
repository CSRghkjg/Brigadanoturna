// BN Presidente: ligação ao Supabase.
// Substitui o antigo api.php: a função api(acao, dados) responde da mesma forma,
// por isso o resto da app (ecrãs e formulários) não precisou de mudar.
'use strict';

const CFG = window.BN_CONFIG;
const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseChave, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'bn-presidente' },
});
const BUCKET = CFG.bucketImagens;
const CONTA = CFG.contaPresidente || 'presidente@brigadanoturna.pt';

// ---------- Datas sempre em hora de Portugal ----------
const FMT_LX = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Lisbon', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});
function partesLisboa(instante) {
  const p = {};
  FMT_LX.formatToParts(instante).forEach((x) => { p[x.type] = x.value; });
  return { ano: +p.year, mes: +p.month - 1, dia: +p.day, h: +p.hour % 24, m: +p.minute, s: +p.second };
}
// "2027-07-30" + "18:00" em hora de Lisboa -> instante ISO (UTC) correto, mesmo com a hora de verão
function lisboaParaISO(data, hora) {
  const [a, me, d] = data.split('-').map(Number);
  const [h, mi] = hora.split(':').map(Number);
  const palpite = Date.UTC(a, me - 1, d, h, mi);
  const p = partesLisboa(new Date(palpite));
  const desvio = Date.UTC(p.ano, p.mes, p.dia, p.h, p.m) - palpite;
  return new Date(palpite - desvio).toISOString();
}

// ---------- Erros em português ----------
function traduzir(erro) {
  const m = (erro && (erro.message || erro.error_description || erro.msg)) || '';
  if (/Invalid login credentials/i.test(m)) return 'Palavra-passe errada.';
  if (/Email not confirmed/i.test(m)) return 'Ainda não confirmaste o email. Abre o link que o Supabase te enviou e volta a entrar.';
  if (/rate limit|too many/i.test(m)) return 'Demasiadas tentativas. Espera uns minutos e tenta outra vez.';
  if (/User already registered/i.test(m)) return 'Já existe uma conta com esse email. Usa "Entrar".';
  if (/Password should be at least/i.test(m)) return 'A palavra-passe tem de ter pelo menos 8 caracteres.';
  if (/should be different from the old/i.test(m)) return 'A nova palavra-passe tem de ser diferente da atual.';
  if (/row-level security|permission denied|JWT/i.test(m)) return 'Sem permissão. Entra outra vez.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Sem ligação à internet.';
  if (/check constraint/i.test(m)) return 'Algum campo é demasiado longo ou inválido.';
  if (/mime type|not supported/i.test(m)) return 'Formato não suportado. Usa JPG, PNG ou WEBP.';
  if (/exceeded the maximum allowed size|Payload too large/i.test(m)) return 'A imagem é demasiado grande (máximo 15 MB).';
  return m || 'Ocorreu um erro.';
}
async function sim(promessa) {
  const { data, error, count } = await promessa;
  if (error) throw new Error(traduzir(error));
  return count !== undefined && count !== null ? { data, count } : data;
}

// ---------- Fotos (Supabase Storage) ----------
// 1.º Cloudinary (fotos otimizadas e redimensionadas sozinhas); se falhar, Supabase Storage
// Cada envio leva uma autorização assinada pelo servidor (/api/fotos), que só a dá ao presidente.
const URL_FOTOS = new URL('../api/fotos', location.href).href;
async function pedirFotos(corpo) {
  const sessao = await sessaoAtual();
  const r = await fetch(URL_FOTOS, {
    method: 'POST', body: JSON.stringify(corpo),
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (sessao ? sessao.access_token : '') },
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.erro || 'Erro ' + r.status); e.estado = r.status; throw e; }
  return j;
}
const autorizacoes = {}; // por pasta; valem 1 hora na Cloudinary, aqui renovam-se aos 30 minutos
function autorizacao(pasta) {
  const a = autorizacoes[pasta];
  if (a && Date.now() - a.em < 30 * 60e3) return a.pedido;
  const nova = { em: Date.now(), pedido: pedirFotos({ acao: 'assinar', pasta }).then((r) => r.campos) };
  nova.pedido.catch(() => { if (autorizacoes[pasta] === nova) delete autorizacoes[pasta]; });
  autorizacoes[pasta] = nova;
  return nova.pedido;
}
async function carregarCloudinary(ficheiro, pasta) {
  const C = window.BN_CONFIG || {};
  if (!C.cloudinaryNome) return null;
  const fd = new FormData();
  fd.append('file', ficheiro);
  try {
    const campos = await autorizacao(pasta).catch((e) => {
      // enquanto a chave não estiver no Vercel (503), usa o envio antigo
      if (e.estado === 503 && C.cloudinaryPreset) return { upload_preset: C.cloudinaryPreset, folder: 'brigada-noturna/' + pasta };
      throw e;
    });
    for (const k in campos) fd.append(k, campos[k]);
    const r = await fetch(`https://api.cloudinary.com/v1_1/${C.cloudinaryNome}/image/upload`, { method: 'POST', body: fd });
    const j = await r.json();
    if (!r.ok || !j.secure_url) { console.warn('Cloudinary:', j.error && j.error.message); return null; }
    return j.secure_url;
  } catch (e) { console.warn('Cloudinary:', e.message); return null; }
}
async function carregarFoto(ficheiro, pasta) {
  const nuvem = await carregarCloudinary(ficheiro, pasta);
  if (nuvem) return nuvem;
  const ext = ficheiro.type === 'image/png' ? 'png' : ficheiro.type === 'image/webp' ? 'webp' : 'jpg';
  const caminho = `${pasta}/${new Date().toISOString().slice(0, 7)}-${crypto.getRandomValues(new Uint32Array(2)).join('')}.${ext}`;
  await sim(sb.storage.from(BUCKET).upload(caminho, ficheiro, { contentType: ficheiro.type || 'image/jpeg', cacheControl: '31536000' }));
  return sb.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl;
}
function caminhoNoBucket(url) {
  const marca = `/storage/v1/object/public/${BUCKET}/`;
  return url && url.includes(marca) ? decodeURIComponent(url.split(marca)[1]) : null;
}
// Apaga os ficheiros onde estiverem (Supabase ou Cloudinary). Chamar só DEPOIS de os tirar da base de dados.
// As fotos do próprio site (assets/...) nunca são apagadas. Se falhar, a foto já não aparece no site na mesma.
async function apagarFotos(urls) {
  urls = urls.filter(Boolean);
  try {
    const caminhos = urls.map(caminhoNoBucket).filter(Boolean);
    for (let i = 0; i < caminhos.length; i += 100) await sb.storage.from(BUCKET).remove(caminhos.slice(i, i + 100));
    const nuvem = urls.filter((u) => u.includes('res.cloudinary.com/'));
    for (let i = 0; i < nuvem.length; i += 100) await pedirFotos({ acao: 'apagar', urls: nuvem.slice(i, i + 100) });
  } catch (e) { console.warn('Apagar fotos:', e.message); }
}
// devolve o endereço a guardar; a foto antiga, se deixar de servir, vai para "antigas"
async function fotoDoFormulario(fd, campo, atual, pasta, antigas) {
  const f = fd.get(campo);
  if (f instanceof File && f.size) {
    const nova = await carregarFoto(f, pasta);
    antigas.push(atual);
    return nova;
  }
  if (fd.get('remover_' + campo) === '1') { antigas.push(atual); return null; }
  return atual || null;
}
// O Supabase devolve no máximo 1000 linhas por pedido: vai buscando aos blocos
async function todas(consulta) {
  const itens = [];
  for (let de = 0; ; de += 1000) {
    const bloco = await sim(consulta().range(de, de + 999));
    itens.push(...bloco);
    if (bloco.length < 1000) return itens;
  }
}

// ---------- Sessão ----------
async function sessaoAtual() {
  const { data } = await sb.auth.getSession();
  return data.session;
}
// Envio automático de respostas por email (função do Vercel em /api/responder, pelo Gmail do grupo)
const URL_ENVIO = new URL('../api/responder', location.href).href;
async function envioConfigurado() {
  try {
    const r = await fetch(URL_ENVIO, { cache: 'no-store' });
    return r.ok && (await r.json()).configurado === true;
  } catch { return false; }
}
async function ePresidente() {
  return !!(await sim(sb.rpc('e_admin')));
}

// ---------- A função que a app usa ----------
async function api(acao, dados = {}) {
  const fd = dados instanceof FormData ? dados : null;
  const g = (k) => String((fd ? fd.get(k) : dados[k]) ?? '').trim();
  const id = Number(g('id')) || null;

  switch (acao) {
    // --- sessão ---
    case 'estado': {
      const sessao = await sessaoAtual();
      const configurado = !!(await sim(sb.rpc('ha_presidente')));
      let autenticado = false;
      if (sessao) autenticado = await ePresidente();
      const email = autenticado ? await envioConfigurado() : false;
      return { configurado, autenticado, csrf: autenticado ? 'supabase' : null, email, utilizador: sessao?.user?.email || null };
    }
    case 'configurar': { // primeira vez: define a palavra-passe única
      await sim(sb.rpc('definir_palavra_passe', { palavra_passe: g('password') }));
      await sim(sb.auth.signInWithPassword({ email: CONTA, password: g('password') }));
      return { csrf: 'supabase' };
    }
    case 'entrar': {
      await sim(sb.auth.signInWithPassword({ email: CONTA, password: g('password') }));
      if (!(await sim(sb.rpc('reivindicar_presidencia')))) {
        await sb.auth.signOut();
        throw new Error('Palavra-passe errada.');
      }
      return { csrf: 'supabase' };
    }
    case 'nova_password':
      await sim(sb.auth.updateUser({ password: g('nova') }));
      return {};
    case 'sair':
      await sb.auth.signOut();
      return {};
    case 'alterar_password': {
      const sessao = await sessaoAtual();
      const { error } = await sb.auth.signInWithPassword({ email: sessao.user.email, password: g('atual') });
      if (error) throw new Error('A palavra-passe atual está errada.');
      await sim(sb.auth.updateUser({ password: g('nova') }));
      return {};
    }

    // --- dúvidas ---
    case 'resumo': {
      // RGPD: as mensagens do formulário só se guardam 12 meses (ver /privacidade/).
      // As que estão publicadas nas FAQ ficam, mas sem nome nem email.
      try {
        const limite = new Date(Date.now() - 365 * 24 * 3600 * 1000).toISOString();
        await sb.from('duvidas').delete().lt('criada_em', limite).eq('publicar_faq', false);
        await sb.from('duvidas').update({ nome: 'Anónimo', email: 'anonimo@brigadanoturna.pt' }).lt('criada_em', limite).eq('publicar_faq', true).neq('email', 'anonimo@brigadanoturna.pt');
      } catch (e) { /* tenta outra vez da próxima vez que a app abrir */ }
      const r = await sim(sb.from('duvidas').select('id', { count: 'exact', head: true }).eq('estado', 'nova'));
      return { novas: r.count || 0 };
    }
    case 'duvidas': {
      const estado = ['nova', 'respondida', 'arquivada'].includes(g('estado')) ? g('estado') : 'nova';
      return { itens: await sim(sb.from('duvidas').select('id,nome,email,mensagem,estado,resposta,respondida_em,publicar_faq,criada_em').eq('estado', estado).order('criada_em', { ascending: false }).limit(200)) };
    }
    case 'duvida_responder': {
      const resposta = g('resposta');
      if (!resposta) throw new Error('Escreve a resposta.');
      const d = await sim(sb.from('duvidas').select('nome,email,mensagem').eq('id', id).single());
      await sim(sb.from('duvidas').update({ resposta, estado: 'respondida', respondida_em: new Date().toISOString(), publicar_faq: g('publicar_faq') === '1' }).eq('id', id));
      const assunto = 'Re: a tua mensagem à Brigada Noturna';
      const corpo = `Olá ${d.nome},\n\n${resposta}\n\n—\nBrigada Noturna\n\n> ${d.mensagem.replace(/\n/g, '\n> ')}`;
      const mailto = `mailto:${encodeURIComponent(d.email)}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
      // Tenta enviar logo a partir da app; se não der, abre o email com a resposta escrita (como antes)
      let aviso = null;
      try {
        const sessao = await sessaoAtual();
        const r = await fetch(URL_ENVIO, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (sessao?.access_token || '') },
          body: JSON.stringify({ id }),
        });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.enviado) return { enviado: true };
        aviso = j.erro || null;
      } catch { aviso = 'Sem ligação ao servidor de email.'; }
      return { enviado: false, mailto, aviso };
    }
    case 'duvida_estado':
      if (!['nova', 'respondida', 'arquivada'].includes(g('estado'))) throw new Error('Estado inválido.');
      await sim(sb.from('duvidas').update({ estado: g('estado') }).eq('id', id));
      return {};
    case 'duvida_faq':
      await sim(sb.from('duvidas').update({ publicar_faq: g('publicar') === '1' }).eq('id', id));
      return {};
    case 'duvida_apagar':
      await sim(sb.from('duvidas').delete().eq('id', id));
      return {};

    // --- eventos ---
    case 'eventos':
      // inclui quantas fotos tem cada evento
      return { itens: await sim(sb.from('eventos').select('*, galeria(count)').order('data_inicio', { ascending: false })) };
    case 'evento_guardar': {
      if (!g('titulo') || !g('data') || !g('hora') || !g('local')) throw new Error('Preenche o nome, a data, a hora e o local.');
      const inicio = lisboaParaISO(g('data'), g('hora'));
      const fim = g('data_fim') ? lisboaParaISO(g('data_fim'), g('hora_fim') || '23:59') : null;
      if (fim && fim < inicio) throw new Error('O fim não pode ser antes do início.');
      const linha = {
        titulo: g('titulo').slice(0, 120), data_inicio: inicio, data_fim: fim, local: g('local').slice(0, 160),
        descricao: g('descricao') || null, visivel: g('visivel') === '1', so_mota: g('so_mota') === '1',
      };
      await sim(id ? sb.from('eventos').update(linha).eq('id', id) : sb.from('eventos').insert(linha));
      return {};
    }
    case 'evento_visivel':
      await sim(sb.from('eventos').update({ visivel: g('visivel') === '1' }).eq('id', id));
      return {};
    case 'evento_apagar': { // apaga o evento, o cartaz e as fotos da galeria desse evento
      const ev = await sim(sb.from('eventos').select('imagem').eq('id', id).single());
      const fotos = await todas(() => sb.from('galeria').select('imagem').eq('evento_id', id).order('id'));
      await sim(sb.from('eventos').delete().eq('id', id)); // as linhas da galeria saem juntas (on delete cascade)
      await apagarFotos([ev.imagem, ...fotos.map((f) => f.imagem)]);
      return {};
    }

    // --- galeria ---
    case 'galeria':
      return { itens: await todas(() => sb.from('galeria').select('*, eventos(id, titulo, data_inicio)').order('ordem').order('id')) };
    case 'galeria_adicionar': {
      const fotos = fd.getAll('fotos[]').filter((f) => f instanceof File && f.size);
      const eventoId = Number(g('evento_id'));
      if (!eventoId) throw new Error('Escolhe o evento a que as fotos pertencem.');
      if (!fotos.length) throw new Error('Escolhe pelo menos uma foto.');
      let adicionadas = 0;
      const erros = [];
      for (const f of fotos) {
        try {
          const url = await carregarFoto(f, 'galeria');
          await sim(sb.from('galeria').insert({ imagem: url, legenda: g('legenda') || null, ordem: 0, evento_id: eventoId }));
          adicionadas++;
        } catch (e) { erros.push(`${f.name}: ${e.message}`); }
      }
      if (!adicionadas) throw new Error(erros[0] || 'Nenhuma foto foi guardada.');
      return { adicionadas, erros };
    }
    case 'galeria_legenda': { // legenda e, se mudar, o evento da foto
      const mudanca = { legenda: g('legenda').slice(0, 160) || null };
      if (Number(g('evento_id'))) mudanca.evento_id = Number(g('evento_id'));
      await sim(sb.from('galeria').update(mudanca).eq('id', id));
      return {};
    }
    case 'galeria_capa': { // passa esta foto para primeiro lugar do seu evento
      const f = await sim(sb.from('galeria').select('evento_id').eq('id', id).single());
      const [primeira] = await sim(sb.from('galeria').select('ordem').eq('evento_id', f.evento_id).order('ordem').limit(1));
      await sim(sb.from('galeria').update({ ordem: (primeira ? primeira.ordem : 0) - 1 }).eq('id', id));
      return {};
    }
    case 'galeria_apagar_varias': {
      const ids = (dados.ids || []).map(Number).filter(Boolean);
      if (!ids.length) throw new Error('Não escolheste nenhuma foto.');
      const fotos = [];
      for (let i = 0; i < ids.length; i += 200) { // aos poucos, para o pedido não ficar grande demais
        const parte = ids.slice(i, i + 200);
        fotos.push(...await sim(sb.from('galeria').select('imagem').in('id', parte)));
        await sim(sb.from('galeria').delete().in('id', parte));
      }
      await apagarFotos(fotos.map((f) => f.imagem));
      return { apagadas: fotos.length };
    }
    case 'galeria_apagar': {
      const f = await sim(sb.from('galeria').select('imagem').eq('id', id).single());
      await sim(sb.from('galeria').delete().eq('id', id));
      await apagarFotos([f.imagem]);
      return {};
    }

    // --- loja ---
    case 'produtos':
      return { itens: await sim(sb.from('produtos').select('*').order('ordem').order('id')) };
    case 'produto_guardar': {
      if (!g('nome')) throw new Error('Escreve o nome do produto.');
      const precoTxt = g('preco').replace(',', '.');
      const preco = precoTxt === '' ? null : Number(precoTxt);
      if (preco !== null && (Number.isNaN(preco) || preco < 0 || preco > 9999)) throw new Error('Preço inválido.');
      const antigas = [];
      let atual = { imagem: null, imagem_verso: null };
      if (id) atual = await sim(sb.from('produtos').select('imagem,imagem_verso').eq('id', id).single());
      const linha = {
        nome: g('nome').slice(0, 100), descricao: g('descricao') || null, preco, visivel: g('visivel') === '1',
        imagem: await fotoDoFormulario(fd, 'imagem', atual.imagem, 'loja', antigas),
        imagem_verso: await fotoDoFormulario(fd, 'imagem_verso', atual.imagem_verso, 'loja', antigas),
      };
      if (id) await sim(sb.from('produtos').update(linha).eq('id', id));
      else {
        const ult = await sim(sb.from('produtos').select('ordem').order('ordem', { ascending: false }).limit(1));
        await sim(sb.from('produtos').insert({ ...linha, ordem: (ult[0]?.ordem || 0) + 1 }));
      }
      await apagarFotos(antigas);
      return {};
    }
    case 'produto_visivel':
      await sim(sb.from('produtos').update({ visivel: g('visivel') === '1' }).eq('id', id));
      return {};
    case 'produto_mover': {
      const lista = await sim(sb.from('produtos').select('id').order('ordem').order('id'));
      const i = lista.findIndex((p) => p.id === id);
      const j = i + (g('direcao') === 'cima' ? -1 : 1);
      if (i >= 0 && lista[j]) {
        [lista[i], lista[j]] = [lista[j], lista[i]];
        await Promise.all(lista.map((p, k) => sim(sb.from('produtos').update({ ordem: k + 1 }).eq('id', p.id))));
      }
      return {};
    }
    case 'produto_apagar': {
      const p = await sim(sb.from('produtos').select('imagem,imagem_verso').eq('id', id).single());
      await sim(sb.from('produtos').delete().eq('id', id));
      await apagarFotos([p.imagem, p.imagem_verso]);
      return {};
    }
  }
  throw new Error('Ação desconhecida.');
}

// Se a sessão expirar a meio, voltar ao ecrã de entrada
sb.auth.onAuthStateChange((evento) => {
  if (evento === 'PASSWORD_RECOVERY' && window.BNmostrarNovaPassword) window.BNmostrarNovaPassword();
  if (evento === 'SIGNED_OUT' && window.S && window.S.csrf && window.BNsessaoTerminada) window.BNsessaoTerminada();
});
