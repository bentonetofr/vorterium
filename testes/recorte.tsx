// Galeria da janela de recorte (só no `npm run dev`): /testes/recorte.html?t=dh|dnd|default&f=circle|square (sem login).
// A imagem é desenhada na hora (uma figura larga e colorida, para ver o que fica de fora do quadro).
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/styles'
import { AvatarCropEditor } from '../src/features/users/components/AvatarCropEditor'

const q = new URLSearchParams(location.search)
const theme = (q.get('t') ?? 'dh') as 'dh' | 'dnd' | 'default'
const shape = (q.get('f') ?? (theme === 'default' ? 'circle' : 'square')) as 'circle' | 'square'

async function makeImage(): Promise<File> {
  const c = document.createElement('canvas')
  c.width = 1600; c.height = 1000
  const x = c.getContext('2d')!
  x.fillStyle = '#2b3a67'; x.fillRect(0, 0, 1600, 1000)
  for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#3f5aa8' : '#223056'; x.fillRect(i * 100, 0, 100, 1000) }
  x.fillStyle = '#f2d27a'; x.beginPath(); x.arc(800, 430, 250, 0, Math.PI * 2); x.fill()
  x.fillStyle = '#1b1f2e'; x.beginPath(); x.arc(720, 390, 36, 0, Math.PI * 2); x.arc(880, 390, 36, 0, Math.PI * 2); x.fill()
  x.lineWidth = 18; x.strokeStyle = '#1b1f2e'; x.beginPath(); x.arc(800, 470, 130, 0.2, Math.PI - 0.2); x.stroke()
  x.fillStyle = '#fff'; x.font = '700 90px sans-serif'; x.textAlign = 'center'; x.fillText('CANTO ESQUERDO', 400, 940); x.fillText('CANTO DIREITO', 1200, 120)
  const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), 'image/png'))
  return new File([blob], 'teste.png', { type: 'image/png' })
}

function Page() {
  const [file, setFile] = useState<File | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  useEffect(() => { void makeImage().then(setFile) }, [])
  return (
    <div style={{ padding: 16 }}>
      {saved && <div><p>Imagem salva (512×512):</p><img id="saida" src={saved} width={160} height={160} style={{ borderRadius: shape === 'circle' ? '50%' : 16 }} /></div>}
      {file && !saved && <AvatarCropEditor file={file} saving={false} theme={theme} shape={shape} onCancel={() => {}}
        title={theme === 'dnd' ? 'Ajustar retrato' : 'Ajustar imagem'} description="Escolha o enquadramento que será exibido no cabeçalho da ficha." confirmLabel="Usar esta imagem"
        onSave={async (f) => { setSaved(URL.createObjectURL(f)) }} />}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Page />)
