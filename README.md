# PCR in 3D · PCR แบบ 3 มิติ

An interactive 3D lesson in one web page. It zooms from the lab bench into the tube, the liquid, the DNA target and single base pairs. English and Thai.

บทเรียน 3 มิติแบบโต้ตอบในหน้าเว็บเดียว ซูมจากโต๊ะปฏิบัติการเข้าไปในหลอด ของเหลว DNA เป้าหมาย จนถึงคู่เบส ใช้ได้ทั้งภาษาไทยและภาษาอังกฤษ

The example is chicken sexing with the CHD1 gene: is this bird a rooster (ZZ) or a hen (ZW)?

ตัวอย่างที่ใช้คือการตรวจเพศไก่ด้วยยีน CHD1 ว่าเป็นเพศผู้ (ZZ) หรือเพศเมีย (ZW)

| Part | ส่วน | What it shows |
|---|---|---|
| Set up | เตรียม | Pipetting the master mix, adding template DNA, loading the thermal cycler |
| Cycle | เพิ่มจำนวน | Denature, anneal, extend, the first three cycles in detail, then 36 cycles of doubling |
| Gel | เจล | Loading, running and reading the gel, with a male or female quiz |

## Use it

Open https://pawatmwit.github.io/pcr-3D/ or download `index.html` and open it in a browser with an internet connection. Press Next, and the zoom follows by itself. Drag to turn, scroll or pinch to zoom, and tap a label to read about it. Arrow keys and presentation clickers move through the steps.

What is real and what is simplified is listed under About, with references.

## Change it

The parts are in `src/`. Edit them, then run `python3 src/build.py` to rebuild `index.html`. The teaching text is in `src/content.js`.

## Credit

Pawat Seritrakul, PhD. Built with Claude (Anthropic) under his supervision.

## License

Teaching content is under [CC BY-NC-SA 4.0](LICENSES/CC-BY-NC-SA-4.0.txt) and code is under the [MIT License](LICENSES/MIT.txt). See [LICENSE.md](LICENSE.md) for details, how to give credit, and third-party material.
