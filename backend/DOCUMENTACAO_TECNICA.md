# Upload de imagens de produtos

O cadastro de produtos aceita `multipart/form-data` em `POST /api/produtos`, protegido pelo
header `x-admin-token`. Envie os campos do produto, `variantes` como JSON e, opcionalmente,
o arquivo no campo `imagem`.

São aceitos arquivos JPG, PNG e WEBP de até 5 MB. O backend valida o tipo e a assinatura do
arquivo e publica imagens em `/uploads`. Em Docker, os arquivos ficam no volume persistente
`product_images`. Configure `PUBLIC_API_URL` com a URL pública da API quando ela não for
acessada por `http://localhost:3333`.

O formulário administrativo mostra uma prévia local da imagem e dos dados do produto antes
do envio; a imagem só é enviada quando o administrador salva o cadastro.