// src/util/svgToPng.ts
// 주요 기능: SVG 문자열을 PNG 이미지(Blob)로 바꾸기 - SVG를 이미지로 불러와 흰 배경의 캔버스에 그린 뒤 PNG로 저장
// 적용 개념: Blob + createObjectURL, Image 로드(비동기), Canvas 2D, toBlob, Promise
// 상호작용 연계: components/scene/exportRoomPng.tsx가 ExportSvg로 만든 문자열을 넘겨 사용. (FR-SAV-05, 설계서 12.4)
//
// 외부 이미지·웹폰트를 쓰지 않는 독립 SVG라서 캔버스가 '오염'(CORS)되지 않아 toBlob이 동작함.
// 흰 배경을 먼저 채우는 이유: 투명한 PNG는 뷰어에 따라 검은 배경으로 보일 수 있기 때문.

export const svgToPngBlob = (svgMarkup: string, width: number, height: number): Promise<Blob> =>
    new Promise((resolve, reject) => {
        const url = URL.createObjectURL(new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' }));
        const image = new Image();

        image.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;

                const context = canvas.getContext('2d');
                if (!context) throw new Error('캔버스를 사용할 수 없어요.');

                context.fillStyle = '#ffffff';
                context.fillRect(0, 0, width, height);
                context.drawImage(image, 0, 0, width, height);

                canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('PNG를 만들지 못했어요.'))), 'image/png');
            } catch (error) {
                reject(error);
            } finally {
                URL.revokeObjectURL(url);
            }
        };

        image.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('이미지를 불러오지 못했어요.'));
        };

        image.src = url;
    });
