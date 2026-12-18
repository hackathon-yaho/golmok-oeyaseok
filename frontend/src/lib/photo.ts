import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader'
import readerWasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

prepareZXingModule({ overrides: { locateFile: () => readerWasmUrl } })

/** 사진 한 장에서 QR을 찾는다. 카메라를 켤 수 없을 때 쓴다. 사진은 이 기기 밖으로 나가지 않는다. */
export async function readPhoto(photo: Blob): Promise<string | undefined> {
  const [code] = await readBarcodes(photo, { formats: ['QRCode'], tryHarder: true, maxNumberOfSymbols: 1 })
  return code?.text
}
