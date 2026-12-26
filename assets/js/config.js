// Ligação ao Supabase. A chave "publishable" é PÚBLICA por natureza (feita para estar no site):
// o que cada pessoa pode ver ou mudar é decidido pelas regras RLS na base de dados.
// Nunca pôr aqui a chave "secret" nem a "service_role".
window.BN_CONFIG = {
  supabaseUrl: 'https://xcrhirnolutbzrlpzdwz.supabase.co',
  supabaseChave: 'sb_publishable_zSH-jRdv1i0rHcwBbamsrA_ciNndW6A',
  bucketImagens: 'imagens',
  // Identificador interno da conta do presidente (não é preciso escrevê-lo: a app só pede a palavra-passe)
  contaPresidente: 'presidente@brigadanoturna.pt',
  // Fotos da app: vão para a Cloudinary (este nome é público), com autorização de /api/fotos, só para o presidente.
  // Nunca pôr aqui a API Secret. Se a Cloudinary falhar, a app usa o Supabase Storage.
  cloudinaryNome: 'bt23gvr4',
  email: 'bn.gmotard@gmail.com',
  instagram: 'https://www.instagram.com/brigadanoturna/',
  facebook: 'https://www.facebook.com/brigada.noturna/',
};
