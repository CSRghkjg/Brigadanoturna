// Ligação ao Supabase. A chave "publishable" é PÚBLICA por natureza (feita para estar no site):
// o que cada pessoa pode ver ou mudar é decidido pelas regras RLS na base de dados.
// Nunca pôr aqui a chave "secret" nem a "service_role".
window.BN_CONFIG = {
  supabaseUrl: 'https://xcrhirnolutbzrlpzdwz.supabase.co',
  supabaseChave: 'sb_publishable_zSH-jRdv1i0rHcwBbamsrA_ciNndW6A',
  bucketImagens: 'imagens',
  email: 'brigadanoturnapap@gmail.com',
  instagram: 'https://www.instagram.com/brigadanoturna/',
  facebook: 'https://www.facebook.com/brigada.noturna/',
};
