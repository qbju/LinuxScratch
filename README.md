# LinuxScratch

A 386 PC emulator written in Scratch that boots **Linux 0.11 with GCC 1.40**, kept here as [goboscript](https://github.com/aspizu/goboscript) source.

It runs on [TurboWarp](https://turbowarp.org/) and can compile and run C inside the emulated Linux:

```
[/usr/root]# echo 'main(){int i,s=0;for(i=1;i<=10;i++)s+=i;printf("gobo %d\n",s);}' > g.c; gcc -o g g.c; ./g
gobo 55
```

## Build

```sh
goboscript build -i . -o linux011-emu.sb3
```

Open the `.sb3` in TurboWarp and press the green flag. Click **INPUT** to type a command line (`^c` sends Ctrl+C, `^d` sends Ctrl+D).

## Layout

- `stage.gs` – CPU/PIC/VGA/IDE state, lookup tables, boot loader chunks
- `PC_386_MMU.gs` – the i386 CPU, MMU/TLB, devices and text renderer
- `HD_ROM.gs` + `assets/data_*.png` – the hard disk image, stored as 3-bit pixels (8 colours, 56 palette PNGs) and read back with `touching color`. Each 32 KB chunk is a 64-byte sector table (zero sector / LZ-coded / shared dictionary sector) followed by RLE+LZ tokens, all Huffman-coded (canonical codes up to 11 bits, six tables chosen by LZ context: sector codes, token header, literal, run byte, offset low, offset high; decoded with an 11-bit lookup table); the 254 most duplicated sectors live in a dictionary decoded once. The last 16 chunks read are kept decoded in an LRU cache.
- `tools/` – the encoders (`enc.py` for plain RLE+LZ streams, `enc2.py` for the per-chunk sector format, `huff.py` for the Huffman layer, `build_v4.py` to regenerate the images, `dec4.py` to verify them)
- `KBD_INPUT.gs` – keyboard input via the ask box

## Notes

- Converted from the original `.sb3` with [sb2gs](https://github.com/aspizu/sb2gs). goboscript can't set costume rotation centers, so the disk-reading probe in `readimgbyte` is offset by (+0.75, −1.125) to sample pixel centers.
- The `status` / `ticks` monitors of the original project are not recreated.

## Known issues

- The text renderer ignores the VGA start address, so after Linux scrolls with hardware scrolling the display shows stale text.
- Font is uppercase only.
- Long lines sent through the ask box at once can drop or reorder keys.

## License

This project is licensed under the GNU General Public License v2.0 (GPL-2.0-only). See [LICENSE](LICENSE).

The disk image in `assets/` contains the Linux 0.11 kernel and GCC 1.40, which are themselves distributed under the GPL. Their source code is available from their original distributions (e.g. https://www.kernel.org/pub/linux/kernel/Historic/ and the GNU project archives).
