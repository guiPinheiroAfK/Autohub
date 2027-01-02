// Upload unsigned para o Cloudinary (ADR 0005). Antes o mesmo fetch estava copiado na
// galeria de fotos, na capa do veículo e no banner/logo da loja.

const cloudName = () => import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined
const preset = () => import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined

/** As duas variáveis do Cloudinary estão no .env? */
export function uploadConfigurado(): boolean {
  return Boolean(cloudName() && preset())
}

/** Envia a imagem para `pasta` e devolve a URL https. Lança erro se o upload falhar. */
export async function enviarImagem(file: File, pasta: string): Promise<string> {
  if (!uploadConfigurado()) throw new Error("Upload de imagens não configurado")

  const form = new FormData()
  form.append("file", file)
  form.append("upload_preset", preset()!)
  form.append("folder", pasta)
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName()}/image/upload`, { method: "POST", body: form })
  if (!res.ok) throw new Error("Falha no upload")
  const json = await res.json() as { secure_url: string }
  return json.secure_url
}
