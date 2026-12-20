// src/components/common/SurfacePreview.tsx
// 주요 기능: 화면 스타일(밝게·패널 색조·색조·다크)을 골랐을 때 '어디가 어떤 색이 되는지'를 보여주는 작은 화면 배치도 - 헤더, 왼쪽 패널, 캔버스(방 바닥은 흰색), 오른쪽 패널
// 적용 개념: 인라인 스타일(선택 목록의 견본은 지금 적용된 스타일과 무관하게 각자의 색으로 그려야 하므로 CSS 변수 대신 데이터에서 직접 가져온 색 사용), aria-hidden
// 상호작용 연계: 헤더의 ThemePicker가 스타일 목록의 각 카드에 그림. 색은 data/themes.ts의 getSurfaceTokens(실제 화면에 적용되는 것과 같은 값).

import { getSurfaceTokens } from '../../data/themes';
import type { SurfaceId, ThemeId } from '../../types/domain';

interface SurfacePreviewProps {
    themeId: ThemeId;
    surfaceId: SurfaceId;
}

const SurfacePreview: React.FC<SurfacePreviewProps> = ({ themeId, surfaceId }) => {
    const tokens = getSurfaceTokens(themeId, surfaceId);
    const border = tokens.slate[200];

    return (
        <div
            aria-hidden="true"
            className="flex h-12 w-full flex-col overflow-hidden rounded-md border"
            style={{ backgroundColor: tokens.slate[50], borderColor: border }}
        >
            {/* 헤더: 로고 자리(주 색상)와 메뉴 자리 */}
            <div className="flex h-2.5 shrink-0 items-center gap-1 px-1" style={{ backgroundColor: tokens.chrome, borderBottom: `1px solid ${border}` }}>
                <span className="h-1 w-3 rounded-full" style={{ backgroundColor: tokens.brand[6] }} />
                <span className="h-1 w-2 rounded-full" style={{ backgroundColor: tokens.slate[300] }} />
            </div>

            <div className="flex min-h-0 flex-1">
                {/* 왼쪽 패널 (카탈로그) */}
                <div className="w-[24%] space-y-0.5 p-0.5" style={{ backgroundColor: tokens.chrome, borderRight: `1px solid ${border}` }}>
                    <span className="block h-1.5 rounded-sm" style={{ backgroundColor: tokens.panel, border: `1px solid ${border}` }} />
                    <span className="block h-1.5 rounded-sm" style={{ backgroundColor: tokens.brand[1] }} />
                </div>

                {/* 캔버스: 바탕은 스타일을 따르고 방 바닥은 항상 흰색 */}
                <div className="grid flex-1 place-items-center" style={{ backgroundColor: tokens.slate[100] }}>
                    <span className="block h-5 w-9 rounded-[2px] border" style={{ backgroundColor: '#ffffff', borderColor: tokens.slate[400] }} />
                </div>

                {/* 오른쪽 패널 (속성·견적) */}
                <div className="w-[24%] space-y-0.5 p-0.5" style={{ backgroundColor: tokens.chrome, borderLeft: `1px solid ${border}` }}>
                    <span className="block h-1 rounded-sm" style={{ backgroundColor: tokens.slate[300] }} />
                    <span className="block h-2 rounded-sm" style={{ backgroundColor: tokens.brand[6] }} />
                </div>
            </div>
        </div>
    );
};

export default SurfacePreview;
