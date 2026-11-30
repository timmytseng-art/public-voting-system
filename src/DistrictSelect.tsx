import React, { useEffect, useState } from 'react';

const OTHER_VALUE = '__other__';
const OTHER_LABEL = '其他(自行輸入)';

interface DistrictSelectProps {
    options: string[]; // the preset list for the currently selected city
    value: string;
    onChange: (value: string) => void;
    style?: React.CSSProperties;
}

// 區/鎮選擇元件:下拉選單列出該縣市的預設清單,最後多一個「其他(自行輸入)」
// 選項;選到它時下方才出現文字輸入框,讓使用者填入清單沒有的區/鎮/鄉/市。
// 若目前的 value 原本就不在 options 清單裡(例如之前已經自行輸入過的值),
// 一開啟就直接顯示輸入框並帶入該值,而不是把使用者填過的資料悄悄蓋掉。
export const DistrictSelect: React.FC<DistrictSelectProps> = ({ options, value, onChange, style }) => {
    const presetMatches = options.includes(value);
    const [showCustomInput, setShowCustomInput] = useState(!presetMatches && !!value);

    // When the city (and therefore `options`) changes from the parent,
    // re-evaluate whether the current value is still one of the presets.
    useEffect(() => {
        setShowCustomInput(!options.includes(value) && !!value);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [options]);

    const selectValue = showCustomInput ? OTHER_VALUE : value;

    return (
        <div style={styles.wrap}>
            <select
                style={style}
                value={selectValue}
                onChange={(e) => {
                    const v = e.target.value;
                    if (v === OTHER_VALUE) {
                        setShowCustomInput(true);
                        onChange('');
                    } else {
                        setShowCustomInput(false);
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
            {showCustomInput && (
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
