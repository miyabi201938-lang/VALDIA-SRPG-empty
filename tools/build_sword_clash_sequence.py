from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SCENE = ROOT / "opening-mv" / "02_sword_clash"
SEQUENCE_OUTPUT = SCENE / "valdia_sword_clash_sequence_test.gif"
INTRO_OUTPUT = SCENE / "valdia_sword_clash_intro_sequence_test.gif"

# 決着カット04は最後だけ。01→02→03を3巡目まで見せてから04で止める。
ORDER = [1, 2, 3, 1, 2, 3, 1, 2, 3, 4]
HOLD_MS = 600
FINAL_HOLD_MS = 500
FADE_MS = 100
FADE_STEPS = 5

def load_sources():
    source = {}
    for index in range(1, 5):
        path = SCENE / f"valdia_sword_clash_frame_{index:02d}.png"
        if not path.is_file():
            raise FileNotFoundError(path)
        with Image.open(path) as im:
            source[index] = im.convert("RGB")
    size = source[1].size
    if any(im.size != size for im in source.values()):
        raise ValueError("原画4枚の画像サイズが一致しません。原画は変更せず停止します。")
    return source

def make_palette(source):
    first = next(iter(source.values()))
    sample = Image.new("RGB", (first.width, first.height * len(source)))
    for i, frame in enumerate(source.values()):
        sample.paste(frame, (0, i * first.height))
    palette = sample.quantize(colors=256, method=Image.Quantize.MEDIANCUT)
    palette_image = Image.new("P", (1, 1))
    palette_image.putpalette(palette.getpalette())
    return palette_image

def append_transition(timeline, durations, start, end):
    for step in range(1, FADE_STEPS + 1):
        timeline.append(Image.blend(start, end, step / FADE_STEPS))
        durations.append(FADE_MS // FADE_STEPS)

def quantize_and_save(timeline, durations, palette_image, output):
    indexed = [
        frame.quantize(palette=palette_image, dither=Image.Dither.FLOYDSTEINBERG)
        for frame in timeline
    ]
    indexed[0].save(
        output,
        save_all=True,
        append_images=indexed[1:],
        duration=durations,
        disposal=2,
        optimize=False,
    )
    total_ms = sum(durations)
    print(f"Created {output} | {timeline[0].width}x{timeline[0].height} | "
          f"{len(indexed)} frames | {total_ms} ms | loop=none")

def build_action_sequence(source):
    timeline, durations = [], []
    sequence = [source[i] for i in ORDER]
    for pos, current in enumerate(sequence):
        timeline.append(current.copy())
        durations.append(FINAL_HOLD_MS if pos == len(sequence) - 1 else HOLD_MS)
        if pos < len(sequence) - 1:
            append_transition(timeline, durations, current, sequence[pos + 1])
    return timeline, durations

def crop_to_frame(image, center_x, center_y, crop_width):
    width, height = image.size
    crop_height = crop_width * 9 / 16
    left = center_x - crop_width / 2
    top = center_y - crop_height / 2
    left = max(0, min(width - crop_width, left))
    top = max(0, min(height - crop_height, top))
    crop = image.crop((
        int(round(left)), int(round(top)),
        int(round(left + crop_width)), int(round(top + crop_height)),
    ))
    return crop.resize((width, height), Image.Resampling.LANCZOS)

def make_zoom_frames(image, start_center, end_center, start_width, end_width, steps):
    width, height = image.size
    frames = []
    for step in range(1, steps + 1):
        t = step / steps
        # ease-in-outでゆっくり顔へ寄る。原画自体には手を加えない。
        eased = t * t * (3 - 2 * t)
        cx = start_center[0] + (end_center[0] - start_center[0]) * eased
        cy = start_center[1] + (end_center[1] - start_center[1]) * eased
        cw = start_width + (end_width - start_width) * eased
        frames.append(crop_to_frame(image, cx, cy, cw))
    return frames

def build_intro_sequence(source):
    master = source[1]
    width, height = master.size
    center = (width / 2, height / 2)

    # 1枚目の同じ原画から、左兵士→右兵士の顔をカメラズームで切り出す。
    # 位置は原画01（1671x941相当）の顔位置に合わせた比率で計算する。
    left_face = (width * 0.338, height * 0.260)
    right_face = (width * 0.713, height * 0.286)
    close_width = width * 0.312
    right_start_width = width * 0.420

    timeline, durations = [master.copy()], [250]

    left_frames = make_zoom_frames(
        master, center, left_face, width, close_width, steps=12
    )
    for frame in left_frames:
        timeline.append(frame)
        durations.append(100)
    timeline.append(left_frames[-1].copy())
    durations.append(350)

    right_frames = make_zoom_frames(
        master, right_face, right_face, right_start_width, close_width, steps=8
    )
    append_transition(timeline, durations, left_frames[-1], right_frames[0])
    for frame in right_frames[1:]:
        timeline.append(frame)
        durations.append(100)
    timeline.append(right_frames[-1].copy())
    durations.append(350)

    # にらみ合いの後、全景へ戻して剣の攻防を開始。
    append_transition(timeline, durations, right_frames[-1], master)

    action_frames, action_durations = build_action_sequence(source)
    timeline.extend(action_frames)
    durations.extend(action_durations)
    return timeline, durations

def main():
    source = load_sources()
    palette_image = make_palette(source)

    sequence_frames, sequence_durations = build_action_sequence(source)
    quantize_and_save(
        sequence_frames, sequence_durations, palette_image, SEQUENCE_OUTPUT
    )

    intro_frames, intro_durations = build_intro_sequence(source)
    quantize_and_save(
        intro_frames, intro_durations, palette_image, INTRO_OUTPUT
    )

if __name__ == "__main__":
    main()
