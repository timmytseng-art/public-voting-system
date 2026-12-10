import React, { useState } from 'react';

const OTHER_VALUE = '__other__';
const OTHER_LABEL = '其他(自行輸入)';

interface DistrictSelectProps {
    options: string[]; // the preset list for the currently selected city
    value: string;
    onChange: (value: string) => void;
    style?: React.CSSProperties;
}

// 區/鎮選擇元件:下拉選單列出該縣市的預設清單,最後多一個「其他(自行輸入)」
// 選項;選到它(或目前的值本來就不在清單裡,例如之前已自行輸入過)時,下方
// 會多出一個文字輸入框,讓使用者填入清單沒有的區/鎮/鄉/市。
//
// 刻意不用 useEffect 判斷「是否要顯示輸入框」——是否顯示輸入框直接從目前
// render 的 props (options/value) 當下算出,而不是存成一份獨立 state 再
// 靠 effect 同步,這樣在 city 切換、value 還沒跟上的那一次 render 裡也不會
// 選單空白或判斷落後一輪。
export const DistrictSelect: React.FC<DistrictSelectProps> = ({ options, value, onChange, style }) => {
    // 使用者在下拉選單主動點選「其他(自行輸入)」後,強制保持輸入框模式,
    // 即使那一刻 value 還是空字串(不在 options 裡,但也不代表要跳回清單)。
    const [forcedCustom, setForcedCustom] = useState(false);

    const isCustom = forcedCustom || (!!value && !options.includes(value));
    const selectValue = isCustom ? OTHER_VALUE : value || options[0] || '';

    return (
        <div style={styles.wrap}>
            <select
                style={style}
                value={selectValue}
                onChange={(e) => {
                    const v = e.target.value;
                    if (v === OTHER_VALUE) {
                        setForcedCustom(true);
                        onChange('');
                    } else {
                        setForcedCustom(false);
                        onChange(v);
                    }
                }}
            >
                {options.map((d) => (
                    <option key={d} value={d}>
                        {d}
                    </option>
                ))}
                <option value={OTHER_VALUE}>{OTHER_LABEL}</option>
            </select>
            {isCustom && (
                <input
                    style={{ ...style, marginTop: '6px' }}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder="請輸入區/鎮/鄉/市名稱"
                />
            )}
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    wrap: { display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 },
};
