hide;
costumes "assets/dot.svg", "assets/dot.svg" as "A", "assets/dot.svg" as "B", "assets/dot.svg" as "C", "assets/dot.svg" as "D", "assets/dot.svg" as "E", "assets/dot.svg" as "F", "assets/dot.svg" as "G", "assets/dot.svg" as "H", "assets/dot.svg" as "I", "assets/dot.svg" as "J", "assets/dot.svg" as "K", "assets/dot.svg" as "L", "assets/dot.svg" as "M", "assets/dot.svg" as "N", "assets/dot.svg" as "O", "assets/dot.svg" as "P", "assets/dot.svg" as "Q", "assets/dot.svg" as "R", "assets/dot.svg" as "S", "assets/dot.svg" as "T", "assets/dot.svg" as "U", "assets/dot.svg" as "V", "assets/dot.svg" as "W", "assets/dot.svg" as "X", "assets/dot.svg" as "Y", "assets/dot.svg" as "Z";
proc loadbootchunk cid {
    cachedboot = $cid;
    delete chunkbuf;
    ls = boot_chunks[$cid + 1];
    delete chunkraw;
    li = 1;
    repeat floor(length(ls) / 4) {
        la = (ls[li] in b64chars) - 1;
        lb = (ls[li + 1] in b64chars) - 1;
        lc = (ls[li + 2] in b64chars) - 1;
        ld = (ls[li + 3] in b64chars) - 1;
        le = la * 262144 + (lb * 4096 + (lc * 64 + ld));
        add floor(le / 65536) to chunkraw;
        add floor(le / 256) % 256 to chunkraw;
        add le % 256 to chunkraw;
        li += 4;
    }
    li = 1;
    repeat length(chunkraw) {
        if length(chunkbuf) < 32768 {
            la = chunkraw[li];
            if la < 128 {
                repeat la + 1 {
                    li += 1;
                    add chunkraw[li] to chunkbuf;
                }
                li += 1;
            }
            elif la < 192 {
                li += 1;
                lb = chunkraw[li];
                repeat la - 124 {
                    add lb to chunkbuf;
                }
                li += 1;
            }
            else {
                li += 1;
                lb = chunkraw[li];
                li += 1;
                lc = chunkraw[li];
                ld = length(chunkbuf) - (lb + lc * 256);
                repeat la - 188 {
                    add chunkbuf[ld] to chunkbuf;
                    ld += 1;
                }
                li += 1;
            }
        }
    }
}
proc readimgbyte boff {
    imggrp = floor($boff / 3);
    if not (imggrp == lastgrp) {
        lastgrp = imggrp;
        imgc = floor(imggrp / 21600) + 1;
        if not (imgc == lastimgc) {
            lastimgc = imgc;
            broadcast_and_wait "hd_show";
            goto_front;
        }
        imgp = imggrp % 21600 * 8;
        img24 = 0;
        imgbit = 0;
        repeat 8 {
            imgb = imgp + imgbit;
            # dot.svg has no rotation center in goboscript, so offset the probe to sample the pixel center
            goto imgb % 480 - 240 + 0.75, 180 - floor(imgb / 480) - 1.125;
            if touching_color("#000000") {
                imgd = 0;
            }
            elif touching_color("#ff0000") {
                imgd = 4;
            }
            elif touching_color("#0000ff") {
                imgd = 1;
            }
            elif touching_color("#00ff00") {
                imgd = 2;
            }
            elif touching_color("#ffffff") {
                imgd = 7;
            }
            elif touching_color("#00ffff") {
                imgd = 3;
            }
            elif touching_color("#ffff00") {
                imgd = 6;
            }
            else {
                imgd = 5;
            }
            img24 = img24 * 8 + imgd;
            imgbit += 1;
        }
        imgb0 = floor(img24 / 65536);
        imgb1 = floor(img24 / 256) % 256;
        imgb2 = img24 % 256;
    }
    imgbit = $boff % 3;
    if imgbit == 0 {
        imgout = imgb0;
    }
    elif imgbit == 1 {
        imgout = imgb1;
    }
    else {
        imgout = imgb2;
    }
}
# Disk image format (v3/v4): each mapped 32 KB chunk starts with 64 sector codes
# (0 = zero sector, 1 = LZ-coded in this stream, 2+n = shared dictionary sector n),
# followed by the LZ tokens for the literal sectors. The dictionary holds the most
# duplicated sectors and is the last stream entry; it is decoded once.
proc readhdraw ent {
    lb = hdoff[$ent];
    lc = hdlen[$ent];
    delete chunkraw;
    li = 0;
    lastimgc = 0;
    lastgrp = -1;
    show;
    goto_front;
    repeat lc {
        readimgbyte lb + li;
        add imgout to chunkraw;
        li += 1;
    }
    hide;
    broadcast_and_wait "hd_hide";
}
# Huffman layer (v4): every stream entry is a bitstream (MSB first) of canonical
# Huffman codes, max 11 bits, with 6 tables by LZ context: 0 sector codes,
# 1 token header, 2 literal, 3 run byte, 4 offset low, 5 offset high.
# hufftab[ctx*2048 + next 11 bits + 1] = symbol*16 + code length.
proc hsym ctx {
    until hnb > 10 {
        hacc = hacc * 256 + chunkraw[li];
        li += 1;
        hnb += 8;
    }
    hv = hufftab[$ctx * 2048 + floor(hacc / hpow[hnb - 10]) + 1];
    hnb -= hv % 16;
    hacc = hacc % hpow[hnb + 1];
    hv = floor(hv / 16);
}
proc lzdecode limit {
    until length(chunkbuf) >= $limit {
        hsym 1;
        la = hv;
        if la < 128 {
            repeat la + 1 {
                hsym 2;
                add hv to chunkbuf;
            }
        }
        elif la < 192 {
            hsym 3;
            lb = hv;
            repeat la - 124 {
                add lb to chunkbuf;
            }
        }
        else {
            hsym 4;
            lb = hv;
            hsym 5;
            lc = hv;
            ld = length(chunkbuf) - (lb + lc * 256) + 1;
            repeat la - 188 {
                add chunkbuf[ld] to chunkbuf;
                ld += 1;
            }
        }
    }
}
proc loadhddict {
    readhdraw length(hdoff);
    delete chunkbuf;
    li = 1;
    hacc = 0;
    hnb = 0;
    lzdecode hddictlen;
    delete hddict;
    hk = 1;
    repeat length(chunkbuf) {
        add chunkbuf[hk] to hddict;
        hk += 1;
    }
    hddictok = 1;
}
proc loadhdchunk cid {
    cachedhd = $cid;
    delete chunkbuf;
    if hdmap[$cid + 1] == 0 {
        repeat 32768 {
            add 0 to chunkbuf;
        }
    }
    else {
        if hddictok == 0 {
            loadhddict;
        }
        readhdraw hdmap[$cid + 1];
        delete chunkbuf;
        li = 1;
        hacc = 0;
        hnb = 0;
        delete hcodes;
        repeat 64 {
            hsym 0;
            add hv to hcodes;
        }
        hk = 1;
        repeat 64 {
            lt = hcodes[hk];
            if lt == 0 {
                repeat 512 {
                    add 0 to chunkbuf;
                }
            }
            elif lt == 1 {
                lzdecode hk * 512;
            }
            else {
                ld = (lt - 2) * 512 + 1;
                repeat 512 {
                    add hddict[ld] to chunkbuf;
                    ld += 1;
                }
            }
            hk += 1;
        }
    }
}
# Keeps the 16 most recently used chunks decoded in hdcache (LRU), so the
# kernel's back-and-forth reads don't re-read the images every time.
proc hdgetslot cid {
    hdclock += 1;
    hds = $cid in hdslot;
    if hds == 0 {
        hds = 1;
        hk = 2;
        repeat 15 {
            if hdslotuse[hk] < hdslotuse[hds] {
                hds = hk;
            }
            hk += 1;
        }
        loadhdchunk $cid;
        hk = (hds - 1) * 32768 + 1;
        lt = 1;
        repeat 32768 {
            hdcache[hk] = chunkbuf[lt];
            hk += 1;
            lt += 1;
        }
        hdslot[hds] = $cid;
    }
    hdslotuse[hds] = hdclock;
}
proc rp32 pa2 {
    a = $pa2 % 4294967296;
    if a < 8388608 {
        b = floor(a / 524288);
        c = floor(a % 524288 / 4) + 1;
        if b == 0 {
            val = mem0[c];
        }
        elif b < 9 {
            if b < 5 {
                if b < 3 {
                    if b < 2 {
                        val = mem1[c];
                    }
                    else {
                        val = mem2[c];
                    }
                }
                elif b < 4 {
                    val = mem3[c];
                }
                else {
                    val = mem4[c];
                }
            }
            elif b < 7 {
                if b < 6 {
                    val = mem5[c];
                }
                else {
                    val = mem6[c];
                }
            }
            elif b < 8 {
                val = mem7[c];
            }
            else {
                val = mem8[c];
            }
        }
        elif b < 13 {
            if b < 11 {
                if b < 10 {
                    val = mem9[c];
                }
                else {
                    val = mem10[c];
                }
            }
            elif b < 12 {
                val = mem11[c];
            }
            else {
                val = mem12[c];
            }
        }
        elif b < 15 {
            if b < 14 {
                val = mem13[c];
            }
            else {
                val = mem14[c];
            }
        }
        else {
            val = mem15[c];
        }
    }
    else {
        val = 4294967295;
    }
}
proc wp32 pa2, v {
    a = $pa2 % 4294967296;
    if a < 8388608 {
        b = floor(a / 524288);
        c = floor(a % 524288 / 4) + 1;
        d = $v % 4294967296;
        if b == 0 {
            mem0[c] = d;
        }
        elif b < 9 {
            if b < 5 {
                if b < 3 {
                    if b < 2 {
                        mem1[c] = d;
                    }
                    else {
                        mem2[c] = d;
                    }
                }
                elif b < 4 {
                    mem3[c] = d;
                }
                else {
                    mem4[c] = d;
                }
            }
            elif b < 7 {
                if b < 6 {
                    mem5[c] = d;
                }
                else {
                    mem6[c] = d;
                }
            }
            elif b < 8 {
                mem7[c] = d;
            }
            else {
                mem8[c] = d;
            }
        }
        elif b < 13 {
            if b < 11 {
                if b < 10 {
                    mem9[c] = d;
                }
                else {
                    mem10[c] = d;
                }
            }
            elif b < 12 {
                mem11[c] = d;
            }
            else {
                mem12[c] = d;
            }
        }
        elif b < 15 {
            if b < 14 {
                mem13[c] = d;
            }
            else {
                mem14[c] = d;
            }
        }
        else {
            mem15[c] = d;
        }
    }
}
proc rp8 pa2 {
    a = $pa2 % 4294967296;
    if a < 8388608 {
        b = floor(a / 524288);
        c = floor(a % 524288 / 4) + 1;
        if b == 0 {
            val = mem0[c];
        }
        elif b < 9 {
            if b < 5 {
                if b < 3 {
                    if b < 2 {
                        val = mem1[c];
                    }
                    else {
                        val = mem2[c];
                    }
                }
                elif b < 4 {
                    val = mem3[c];
                }
                else {
                    val = mem4[c];
                }
            }
            elif b < 7 {
                if b < 6 {
                    val = mem5[c];
                }
                else {
                    val = mem6[c];
                }
            }
            elif b < 8 {
                val = mem7[c];
            }
            else {
                val = mem8[c];
            }
        }
        elif b < 13 {
            if b < 11 {
                if b < 10 {
                    val = mem9[c];
                }
                else {
                    val = mem10[c];
                }
            }
            elif b < 12 {
                val = mem11[c];
            }
            else {
                val = mem12[c];
            }
        }
        elif b < 15 {
            if b < 14 {
                val = mem13[c];
            }
            else {
                val = mem14[c];
            }
        }
        else {
            val = mem15[c];
        }
        d = pow2[a % 4 * 8 + 1];
        val = floor(val / d) % 256;
    }
    else {
        val = 255;
    }
}
proc drawcell cx, cy, ch, col {
    dcx = $cx;
    dcy = $cy;
    if not (dcx < 0) and (dcx < 80 and (not (dcy < 0) and dcy < 25)) {
        dck = dcy * 80 + (dcx + 1);
        dcc = $col * 256 + $ch % 256;
        if not (dcc == cellcache[dck]) {
            cellcache[dck] = dcc;
            dcd = palrgb[$col % 16 + 1];
            dce = palrgb[floor($col % 256 / 16) + 1];
            dctx = $ch % 256;
            set_pen_size 6;
            set_pen_color dce;
            dcty = (dcx * 4 + 1.5 - 160) * 1.5;
            goto dcty, (100 - (dcy * 8 + 1.5)) * 1.5;
            pen_down;
            goto dcty, (100 - (dcy * 8 + 5.5)) * 1.5;
            pen_up;
            if not (dctx == 32) and not (dctx == 0) {
                set_pen_size 2;
                set_pen_color dcd;
                dci = 0;
                repeat 8 {
                    dcf = font[dctx * 8 + dci + 1];
                    if dcf > 0 {
                        dcj = 0;
                        repeat 4 {
                            dcty = floor(dcf / pow2[4 - dcj]);
                            if dcty % 2 == 1 {
                                goto (dcx * 4 + dcj - 160) * 1.5, (100 - (dcy * 8 + dci)) * 1.5;
                                pen_down;
                                pen_up;
                            }
                            dcj += 1;
                        }
                    }
                    dci += 1;
                }
            }
        }
    }
}
proc presentcells {
    if length(dirtycells) > 0 {
        pi = 1;
        repeat length(dirtycells) {
            pk = dirtycells[pi];
            pcv = backbuf[pk];
            if not (pcv == cellcache[pk]) {
                px = (pk - 1) % 80;
                py = floor((pk - 1) / 80);
                drawcell px, py, pcv % 256, floor(pcv / 256);
            }
            pi += 1;
        }
        delete dirtycells;
    }
}
proc wp8 pa2, v {
    a = $pa2 % 4294967296;
    if a < 8388608 {
        b = floor(a / 524288);
        c = floor(a % 524288 / 4) + 1;
        if b == 0 {
            val = mem0[c];
        }
        elif b < 9 {
            if b < 5 {
                if b < 3 {
                    if b < 2 {
                        val = mem1[c];
                    }
                    else {
                        val = mem2[c];
                    }
                }
                elif b < 4 {
                    val = mem3[c];
                }
                else {
                    val = mem4[c];
                }
            }
            elif b < 7 {
                if b < 6 {
                    val = mem5[c];
                }
                else {
                    val = mem6[c];
                }
            }
            elif b < 8 {
                val = mem7[c];
            }
            else {
                val = mem8[c];
            }
        }
        elif b < 13 {
            if b < 11 {
                if b < 10 {
                    val = mem9[c];
                }
                else {
                    val = mem10[c];
                }
            }
            elif b < 12 {
                val = mem11[c];
            }
            else {
                val = mem12[c];
            }
        }
        elif b < 15 {
            if b < 14 {
                val = mem13[c];
            }
            else {
                val = mem14[c];
            }
        }
        else {
            val = mem15[c];
        }
        d = pow2[a % 4 * 8 + 1];
        e = val - floor(val / d) % 256 * d;
        e += $v % 256 * d;
        if b == 0 {
            mem0[c] = e;
        }
        elif b < 9 {
            if b < 5 {
                if b < 3 {
                    if b < 2 {
                        mem1[c] = e;
                    }
                    else {
                        mem2[c] = e;
                    }
                }
                elif b < 4 {
                    mem3[c] = e;
                }
                else {
                    mem4[c] = e;
                }
            }
            elif b < 7 {
                if b < 6 {
                    mem5[c] = e;
                }
                else {
                    mem6[c] = e;
                }
            }
            elif b < 8 {
                mem7[c] = e;
            }
            else {
                mem8[c] = e;
            }
        }
        elif b < 13 {
            if b < 11 {
                if b < 10 {
                    mem9[c] = e;
                }
                else {
                    mem10[c] = e;
                }
            }
            elif b < 12 {
                mem11[c] = e;
            }
            else {
                mem12[c] = e;
            }
        }
        elif b < 15 {
            if b < 14 {
                mem13[c] = e;
            }
            else {
                mem14[c] = e;
            }
        }
        else {
            mem15[c] = e;
        }
        if not (a < 753664) and a < 757664 {
            ptk = floor((a - 753664) / 2) + 1;
            ptc = backbuf[ptk];
            if a % 2 == 0 {
                ptc = floor(ptc / 256) * 256 + $v % 256;
            }
            else {
                ptc = ptc % 256 + $v % 256 * 256;
            }
            if not (ptc == backbuf[ptk]) {
                backbuf[ptk] = ptc;
                add ptk to dirtycells;
            }
        }
    }
}
proc translate va2, wr {
    va = $va2 % 4294967296;
    if cr0 < 2147483648 {
        pa = va;
    }
    else {
        tvp = floor(va / 4096);
        tidx = tvp % 64 + 1;
        if tlbgen[tidx] == tlbcurgen and tlbtag[tidx] == tvp {
            if $wr == 1 and (segs[2] % 4 == 3 and tlbwr[tidx] == 0) {
                pf = 1;
                cr2 = va;
                pferr = 7;
            }
            else {
                pa = tlbpa[tidx] + va % 4096;
            }
        }
        else {
            tx = cr3 - cr3 % 4096 + floor(va / 4194304) * 4;
            rp32 tx;
            ty = val;
            if ty % 2 == 0 {
                pf = 1;
                cr2 = va;
                pferr = $wr * 2 + (segs[2] % 4 == 3) * 4;
            }
            else {
                tx = ty - ty % 4096 + floor(va / 4096) % 1024 * 4;
                rp32 tx;
                if val % 2 == 0 {
                    pf = 1;
                    cr2 = va;
                    pferr = $wr * 2 + (segs[2] % 4 == 3) * 4;
                }
                else {
                    tlbgen[tidx] = tlbcurgen;
                    tlbtag[tidx] = tvp;
                    tlbpa[tidx] = val - val % 4096;
                    if floor(ty / 2) % 2 == 1 and floor(val / 2) % 2 == 1 {
                        tlbwr[tidx] = 1;
                    }
                    else {
                        tlbwr[tidx] = 0;
                    }
                    if $wr == 1 and (segs[2] % 4 == 3 and tlbwr[tidx] == 0) {
                        pf = 1;
                        cr2 = va;
                        pferr = 7;
                    }
                    else {
                        pa = tlbpa[tidx] + va % 4096;
                    }
                }
            }
        }
    }
}
proc f8 {
    va = pc % 4294967296;
    if cr0 < 2147483648 {
        pa = va;
    }
    else {
        tvp = floor(va / 4096);
        if icgen == tlbcurgen and icvpage == tvp {
            pa = icppage + va % 4096;
        }
        else {
            translate va, 0;
            if pf == 0 {
                icgen = tlbcurgen;
                icvpage = tvp;
                icppage = pa - pa % 4096;
            }
        }
    }
    if pf == 0 {
        if pa < 524288 {
            val = mem0[floor(pa / 4) + 1];
            d = pow2[pa % 4 * 8 + 1];
            val = floor(val / d) % 256;
        }
        else {
            rp8 pa;
        }
        pc += 1;
    }
}
proc r8 va2 {
    va = $va2 % 4294967296;
    if cr0 < 2147483648 {
        pa = va;
    }
    else {
        tvp = floor(va / 4096);
        tidx = tvp % 64 + 1;
        if tlbgen[tidx] == tlbcurgen and tlbtag[tidx] == tvp {
            pa = tlbpa[tidx] + va % 4096;
        }
        else {
            translate va, 0;
        }
    }
    if pf == 0 {
        if pa < 524288 {
            val = mem0[floor(pa / 4) + 1];
            d = pow2[pa % 4 * 8 + 1];
            val = floor(val / d) % 256;
        }
        else {
            rp8 pa;
        }
    }
}
proc w8 va2, v {
    va = $va2 % 4294967296;
    if cr0 < 2147483648 {
        pa = va;
    }
    else {
        tvp = floor(va / 4096);
        tidx = tvp % 64 + 1;
        if tlbgen[tidx] == tlbcurgen and tlbtag[tidx] == tvp {
            if segs[2] % 4 == 3 and tlbwr[tidx] == 0 {
                pf = 1;
                cr2 = va;
                pferr = 7;
            }
            else {
                pa = tlbpa[tidx] + va % 4096;
            }
        }
        else {
            translate va, 1;
        }
    }
    if pf == 0 {
        if pa < 524288 {
            c = floor(pa / 4) + 1;
            val = mem0[c];
            d = pow2[pa % 4 * 8 + 1];
            e = val - floor(val / d) % 256 * d;
            e += $v % 256 * d;
            mem0[c] = e;
        }
        else {
            wp8 pa, $v;
        }
    }
}
proc r16 va2 {
    if $va2 % 4 < 3 {
        va = $va2 % 4294967296;
        if cr0 < 2147483648 {
            pa = va;
        }
        else {
            tvp = floor(va / 4096);
            tidx = tvp % 64 + 1;
            if tlbgen[tidx] == tlbcurgen and tlbtag[tidx] == tvp {
                pa = tlbpa[tidx] + va % 4096;
            }
            else {
                translate va, 0;
            }
        }
        if pf == 0 {
            if pa < 524288 {
                val = mem0[floor(pa / 4) + 1];
            }
            else {
                rp32 pa - pa % 4;
            }
            e = pow2[pa % 4 * 8 + 1];
            val = floor(val / e) % 65536;
        }
    }
    else {
        r8 $va2;
        e = val;
        if pf == 0 {
            r8 $va2 + 1;
            val = e + val * 256;
        }
    }
}
proc w16 va2, v {
    f = $v % 65536;
    w8 $va2, f % 256;
    if pf == 0 {
        w8 $va2 + 1, floor(f / 256);
    }
}
proc r32 va2 {
    if $va2 % 4 == 0 {
        va = $va2 % 4294967296;
        if cr0 < 2147483648 {
            pa = va;
        }
        else {
            tvp = floor(va / 4096);
            tidx = tvp % 64 + 1;
            if tlbgen[tidx] == tlbcurgen and tlbtag[tidx] == tvp {
                pa = tlbpa[tidx] + va % 4096;
            }
            else {
                translate va, 0;
            }
        }
        if pf == 0 {
            if pa < 524288 {
                val = mem0[floor(pa / 4) + 1];
            }
            else {
                rp32 pa;
            }
        }
    }
    else {
        r16 $va2;
        g = val;
        if pf == 0 {
            r16 $va2 + 2;
            val = g + val * 65536;
        }
    }
}
proc w32 va2, v {
    g = $v % 4294967296;
    if $va2 % 4 == 0 {
        va = $va2 % 4294967296;
        if cr0 < 2147483648 {
            pa = va;
        }
        else {
            tvp = floor(va / 4096);
            tidx = tvp % 64 + 1;
            if tlbgen[tidx] == tlbcurgen and tlbtag[tidx] == tvp {
                if segs[2] % 4 == 3 and tlbwr[tidx] == 0 {
                    pf = 1;
                    cr2 = va;
                    pferr = 7;
                }
                else {
                    pa = tlbpa[tidx] + va % 4096;
                }
            }
            else {
                translate va, 1;
            }
        }
        if pf == 0 {
            if pa < 524288 {
                mem0[floor(pa / 4) + 1] = g;
            }
            elif pa < 753664 or not (pa < 757664) {
                wp32 pa, g;
            }
            else {
                w16 $va2, g % 65536;
                if pf == 0 {
                    w16 $va2 + 2, floor(g / 65536);
                }
            }
        }
    }
    else {
        w16 $va2, g % 65536;
        if pf == 0 {
            w16 $va2 + 2, floor(g / 65536);
        }
    }
}
proc gr8 i2 {
    r1 = $i2 % 4 + 1;
    if $i2 < 4 {
        val = regs[r1] % 256;
    }
    else {
        val = floor(regs[r1] / 256) % 256;
    }
}
proc sr8 i2, v {
    r1 = $i2 % 4 + 1;
    r2 = regs[r1];
    r3 = $v % 256;
    if $i2 < 4 {
        regs[r1] = r2 - r2 % 256 + r3;
    }
    else {
        regs[r1] = r2 - floor(r2 / 256) % 256 * 256 + r3 * 256;
    }
}
proc sr16 i2, v {
    r1 = $i2 + 1;
    r2 = regs[r1];
    regs[r1] = r2 - r2 % 65536 + $v % 65536;
}
proc grop i2 {
    r1 = regs[$i2 + 1];
    if op32 == 1 {
        val = r1;
    }
    else {
        val = r1 % 65536;
    }
}
proc srop i2, v {
    if op32 == 1 {
        regs[$i2 + 1] = $v % 4294967296;
    }
    else {
        sr16 $i2, $v;
    }
}
proc flog r, m, s2 {
    fl1 = $r % $m;
    res = fl1;
    fl2 = (fl1 == 0) * 64 + not (fl1 < $s2) * 128 + parity[fl1 % 256 + 1];
    fl3 = eflags;
    fl3 = fl3 - fl3 % 4096 + efclear[fl3 % 4096 + 1];
    eflags = fl3 + fl2;
}
proc fadd a2, b2, m, s2 {
    fl5 = $a2 + $b2;
    flog fl5, $m, $s2;
    if not (fl5 < $m) {
        eflags += 1;
    }
    if $a2 < $s2 == $b2 < $s2 and not ($a2 < $s2 == res < $s2) {
        eflags += 2048;
    }
}
proc fsub a2, b2, m, s2 {
    fl5 = $a2 - $b2;
    flog fl5, $m, $s2;
    if $a2 < $b2 {
        eflags += 1;
    }
    if not ($a2 < $s2 == $b2 < $s2) and not ($a2 < $s2 == res < $s2) {
        eflags += 2048;
    }
}
proc checkcc cc {
    cc1 = $cc % 16;
    cc2 = cc1 - cc1 % 2;
    cc3 = 0;
    if cc2 == 4 {
        cc3 = floor(eflags / 64) % 2;
    }
    elif cc2 == 2 {
        cc3 = eflags % 2;
    }
    elif cc2 == 6 {
        if eflags % 2 == 1 or floor(eflags / 64) % 2 == 1 {
            cc3 = 1;
        }
    }
    elif cc2 == 12 {
        cc3 = not (floor(eflags / 128) % 2 == floor(eflags / 2048) % 2);
    }
    elif cc2 == 14 {
        if floor(eflags / 64) % 2 == 1 or not (floor(eflags / 128) % 2 == floor(eflags / 2048) % 2) {
            cc3 = 1;
        }
    }
    elif cc2 == 8 {
        cc3 = floor(eflags / 128) % 2;
    }
    elif cc2 == 0 {
        cc3 = floor(eflags / 2048) % 2;
    }
    else {
        cc3 = floor(eflags / 4) % 2;
    }
    if cc1 % 2 == 1 {
        ok = 1 - cc3;
    }
    else {
        ok = cc3;
    }
}
proc bitop a2, b2, mode, bits {
    bt1 = $a2;
    bt2 = $b2;
    res = 0;
    bt3 = 1;
    if $mode == 0 {
        until bt1 == 0 or bt2 == 0 {
            res += niband[bt1 % 16 * 16 + bt2 % 16 + 1] * bt3;
            bt1 = floor(bt1 / 16);
            bt2 = floor(bt2 / 16);
            bt3 *= 16;
        }
    }
    elif $mode == 1 {
        until bt1 == 0 and bt2 == 0 {
            if bt1 == 0 {
                res += bt2 * bt3;
                bt2 = 0;
            }
            elif bt2 == 0 {
                res += bt1 * bt3;
                bt1 = 0;
            }
            else {
                res += nibor[bt1 % 16 * 16 + bt2 % 16 + 1] * bt3;
                bt1 = floor(bt1 / 16);
                bt2 = floor(bt2 / 16);
                bt3 *= 16;
            }
        }
    }
    else {
        until bt1 == 0 and bt2 == 0 {
            if bt1 == 0 {
                res += bt2 * bt3;
                bt2 = 0;
            }
            elif bt2 == 0 {
                res += bt1 * bt3;
                bt1 = 0;
            }
            else {
                res += nibxor[bt1 % 16 * 16 + bt2 % 16 + 1] * bt3;
                bt1 = floor(bt1 / 16);
                bt2 = floor(bt2 / 16);
                bt3 *= 16;
            }
        }
    }
}
proc loadseg idx, sel {
    ls1 = $idx + 1;
    ls2 = $sel % 65536;
    segs[ls1] = ls2;
    if cr0 % 2 == 0 {
        segbase[ls1] = ls2 * 16;
        seglim[ls1] = 65535;
        segflg[ls1] = 0;
    }
    elif ls2 < 4 {
        segbase[ls1] = 0;
        seglim[ls1] = 0;
        segflg[ls1] = 0;
    }
    else {
        if floor(ls2 / 4) % 2 == 1 {
            ls3 = ldtrbase;
        }
        else {
            ls3 = gdtrbase;
        }
        ls3 += ls2 - ls2 % 8;
        r32 ls3;
        ls4 = val;
        r32 ls3 + 4;
        ls5 = val;
        segbase[ls1] = floor(ls4 / 65536) + (ls5 % 256 * 65536 + floor(ls5 / 16777216) * 16777216);
        segflg[ls1] = floor(ls5 / 256) % 65536;
    }
    if $idx == 1 {
        if cr0 % 2 == 1 and floor(segflg[2] / 16384) % 2 == 1 {
            def32 = 1;
        }
        else {
            def32 = 0;
        }
    }
}
proc push16 v {
    if cr0 % 2 == 1 and floor(segflg[3] / 16384) % 2 == 1 {
        ps1 = (regs[5] - 2) % 4294967296;
        regs[5] = ps1;
    }
    else {
        ps1 = (regs[5] % 65536 - 2) % 65536;
        sr16 4, ps1;
    }
    w16 segbase[3] + ps1, $v;
}
proc pop16 {
    if cr0 % 2 == 1 and floor(segflg[3] / 16384) % 2 == 1 {
        ps1 = regs[5];
        r16 segbase[3] + ps1;
        if pf == 0 {
            regs[5] = (ps1 + 2) % 4294967296;
        }
    }
    else {
        ps1 = regs[5] % 65536;
        r16 segbase[3] + ps1;
        if pf == 0 {
            sr16 4, ps1 + 2;
        }
    }
}
proc push32 v {
    if cr0 % 2 == 1 and floor(segflg[3] / 16384) % 2 == 1 {
        ps1 = (regs[5] - 4) % 4294967296;
        regs[5] = ps1;
    }
    else {
        ps1 = (regs[5] % 65536 - 4) % 65536;
        sr16 4, ps1;
    }
    w32 segbase[3] + ps1, $v;
}
proc pop32 {
    if cr0 % 2 == 1 and floor(segflg[3] / 16384) % 2 == 1 {
        ps1 = regs[5];
        r32 segbase[3] + ps1;
        if pf == 0 {
            regs[5] = (ps1 + 4) % 4294967296;
        }
    }
    else {
        ps1 = regs[5] % 65536;
        r32 segbase[3] + ps1;
        if pf == 0 {
            sr16 4, ps1 + 4;
        }
    }
}
proc pushop v {
    if op32 == 1 {
        push32 $v;
    }
    else {
        push16 $v;
    }
}
proc popop {
    if op32 == 1 {
        pop32;
    }
    else {
        pop16;
    }
}
proc switchtss sel {
    ts1 = $sel % 65536;
    if trbase > 0 {
        wp32 trbase + 28, cr3;
        wp32 trbase + 32, eip;
        wp32 trbase + 36, eflags;
        ts2 = 1;
        repeat 8 {
            wp32 trbase + (36 + ts2 * 4), regs[ts2];
            ts2 += 1;
        }
        ts2 = 1;
        repeat 6 {
            wp32 trbase + (68 + ts2 * 4), segs[ts2];
            ts2 += 1;
        }
        wp32 trbase + 96, ldtrsel;
    }
    ts2 = gdtrbase + (ts1 - ts1 % 8);
    rp32 ts2;
    ts3 = val;
    rp32 ts2 + 4;
    ts4 = val;
    trsel = ts1;
    trbase = floor(ts3 / 65536) + (ts4 % 256 * 65536 + floor(ts4 / 16777216) * 16777216);
    rp32 trbase + 28;
    cr3 = val;
    rp32 trbase + 32;
    eip = val;
    rp32 trbase + 36;
    eflags = val;
    ts2 = 1;
    repeat 8 {
        rp32 trbase + (36 + ts2 * 4);
        regs[ts2] = val;
        ts2 += 1;
    }
    rp32 trbase + 96;
    ts2 = val % 65536;
    if ts2 < 4 {
        ldtrsel = 0;
        ldtrbase = 0;
    }
    else {
        ldtrsel = ts2;
        ts3 = gdtrbase + (ts2 - ts2 % 8);
        rp32 ts3;
        ts4 = val;
        rp32 ts3 + 4;
        ts5 = val;
        ldtrbase = floor(ts4 / 65536) + (ts5 % 256 * 65536 + floor(ts5 / 16777216) * 16777216);
    }
    ts5 = 0;
    repeat 6 {
        rp32 trbase + (72 + ts5 * 4);
        loadseg ts5, val % 65536;
        ts5 += 1;
    }
}
proc biosint vec {
    bi1 = floor(regs[1] % 65536 / 256);
    bi2 = regs[1] % 256;
    if $vec == 16 {
        if bi1 == 3 {
            sr16 2, 1543;
            sr16 3, 0;
        }
        if bi1 == 15 {
            sr16 0, 20483;
            sr16 3, 0;
        }
        if bi1 == 18 {
            sr16 3, 3;
            sr16 2, 0;
        }
    }
    if $vec == 19 {
        if bi1 == 0 {
            sr8 4, 0;
            eflags -= eflags % 2;
        }
        if bi1 == 2 {
            bi3 = floor(regs[2] % 65536 / 256) + floor(regs[2] % 256 / 64) * 256;
            bi4 = regs[2] % 64;
            bi5 = floor(regs[3] % 65536 / 256);
            cnt = bi2 * 512;
            k = ((bi3 * 2 + bi5) * 18 + (bi4 - 1)) * 512;
            j = segbase[1] + regs[4] % 65536;
            repeat cnt {
                tx = floor(k / 32768);
                if not (tx == cachedboot) {
                    loadbootchunk tx;
                }
                wp8 j, chunkbuf[k % 32768 + 1];
                k += 1;
                j += 1;
            }
            sr8 4, 0;
            eflags -= eflags % 2;
        }
        if bi1 == 8 {
            if regs[3] % 256 == 128 {
                sr8 4, 0;
                sr16 1, 39270;
                sr16 2, 3841;
                eflags -= eflags % 2;
            }
            else {
                sr8 4, 0;
                sr16 1, 20242;
                sr16 2, 257;
                sr16 3, 4;
                eflags -= eflags % 2;
            }
        }
    }
    if $vec == 21 {
        if bi1 == 136 {
            sr16 0, 7168;
            eflags -= eflags % 2;
        }
        elif eflags % 2 == 0 {
            eflags += 1;
        }
    }
    if $vec == 17 {
        sr16 0, 33;
    }
    if $vec == 18 {
        sr16 0, 640;
    }
    if $vec == 22 {
        if bi1 == 2 {
            sr8 0, 0;
        }
    }
}
proc doint vec, haserr, err {
    if cr0 % 2 == 0 {
        biosint $vec;
    }
    else {
        x1 = idtrbase + $vec * 8;
        r32 x1;
        x2 = val;
        r32 x1 + 4;
        x3 = val;
        x4 = floor(x2 / 65536);
        x5 = x2 % 65536 + floor(x3 / 65536) * 65536;
        if x4 % 4 < segs[2] % 4 {
            sv0 = segs[3];
            sv1 = regs[5];
            r32 trbase + 4;
            sv2 = val;
            r16 trbase + 8;
            loadseg 2, val;
            regs[5] = sv2;
            push32 sv0;
            push32 sv1;
        }
        push32 eflags;
        push32 segs[2];
        push32 eip;
        if $haserr > 0 {
            push32 $err;
        }
        if floor(x3 / 256) % 16 == 14 {
            if floor(eflags / 512) % 2 == 1 {
                eflags += -512;
            }
        }
        if floor(eflags / 256) % 2 == 1 {
            eflags += -256;
        }
        loadseg 1, x4;
        eip = x5;
    }
}
proc idereadsec lba {
    delete idebuf;
    id1 = $lba in hdsecid;
    if id1 > 0 {
        id2 = (id1 - 1) * 512 + 1;
        repeat 512 {
            add hdsecdata[id2] to idebuf;
            id2 += 1;
        }
    }
    else {
        hdgetslot floor($lba / 64);
        id3 = (hds - 1) * 32768 + $lba % 64 * 512 + 1;
        repeat 512 {
            add hdcache[id3] to idebuf;
            id3 += 1;
        }
    }
    idepos = 1;
    idestat = 88;
}
proc idewritesec lba {
    id1 = $lba in hdsecid;
    if id1 > 0 {
        id2 = (id1 - 1) * 512 + 1;
        id3 = 1;
        repeat 512 {
            hdsecdata[id2] = idebuf[id3];
            id2 += 1;
            id3 += 1;
        }
    }
    else {
        add $lba to hdsecid;
        id3 = 1;
        repeat 512 {
            add idebuf[id3] to hdsecdata;
            id3 += 1;
        }
    }
}
proc ioin port, sz {
    val = 0;
    io1 = $port;
    if io1 == 32 {
        val = picm_irr;
    }
    if io1 == 33 {
        val = picm_imr;
    }
    if io1 == 160 {
        val = pics_irr;
    }
    if io1 == 161 {
        val = pics_imr;
    }
    if io1 == 96 {
        if length(kbdbuf) > 0 {
            val = kbdbuf[1];
delete kbdbuf[1];
            if length(kbdbuf) == 0 {
                kbdstat -= kbdstat % 2;
            }
        }
    }
    if io1 == 97 {
        val = 32;
    }
    if io1 == 120 {
        if not (uidx > length(userbytes)) {
            val = userbytes[uidx];
            uidx += 1;
        }
    }
    if io1 == 100 {
        val = kbdstat;
    }
    if io1 == 113 {
        if cmosidx == 2 {
            val = 48;
        }
        if cmosidx == 4 {
            val = 18;
        }
        if cmosidx == 7 {
            val = 5;
        }
        if cmosidx == 8 {
            val = 18;
        }
        if cmosidx == 9 {
            val = 145;
        }
        if cmosidx == 18 {
            val = 240;
        }
    }
    if io1 == 986 {
        val = 8;
    }
    if io1 == 496 {
        if not (idepos > 512) {
            if $sz == 2 {
                val = idebuf[idepos] + idebuf[idepos + 1] * 256;
                idepos += 2;
            }
            else {
                val = idebuf[idepos];
                idepos += 1;
            }
            if idepos > 512 {
                iderem += -1;
                if iderem > 0 {
                    idelba += 1;
                    sv5 = val;
                    idereadsec idelba;
                    val = sv5;
                    if floor(pics_irr / 64) % 2 == 0 {
                        pics_irr += 64;
                    }
                    if floor(picm_irr / 4) % 2 == 0 {
                        picm_irr += 4;
                    }
                }
                else {
                    idestat = 80;
                }
            }
        }
    }
    if io1 == 497 {
        val = 1;
    }
    if io1 == 503 or io1 == 1014 {
        val = idestat;
    }
    if io1 == 498 {
        val = idensect;
    }
    if io1 == 499 {
        val = idesec;
    }
    if io1 == 500 {
        val = idecyl % 256;
    }
    if io1 == 501 {
        val = floor(idecyl / 256);
    }
    if io1 == 1012 {
        val = fdcmsr;
    }
}
proc ioout port, val2, sz {
    io1 = $port;
    io2 = $val2;
    if io1 == 32 {
        if floor(io2 / 32) % 2 == 1 {
            picm_isr = 0;
        }
        elif floor(io2 / 16) % 2 == 1 {
            picm_step = 1;
            picm_icw0 = io2;
        }
    }
    if io1 == 33 {
        if picm_step == 0 {
            picm_imr = io2;
        }
        else {
            if picm_step == 1 {
                picm_base = io2 - io2 % 8;
                picm_step = 2;
            }
            if picm_step == 2 {
                if picm_icw0 % 2 == 1 {
                    picm_step = 3;
                }
                else {
                    picm_step = 0;
                }
            }
            if picm_step == 3 {
                picm_step = 0;
            }
        }
    }
    if io1 == 160 {
        if floor(io2 / 32) % 2 == 1 {
            pics_isr = 0;
        }
        elif floor(io2 / 16) % 2 == 1 {
            pics_step = 1;
            pics_icw0 = io2;
        }
    }
    if io1 == 161 {
        if pics_step == 0 {
            pics_imr = io2;
        }
        else {
            if pics_step == 1 {
                pics_base = io2 - io2 % 8;
                pics_step = 2;
            }
            if pics_step == 2 {
                if pics_icw0 % 2 == 1 {
                    pics_step = 3;
                }
                else {
                    pics_step = 0;
                }
            }
            if pics_step == 3 {
                pics_step = 0;
            }
        }
    }
    if io1 == 112 {
        cmosidx = io2 % 128;
    }
    if io1 == 120 {
        delete userbytes;
        instr = username();
        inidx = 1;
        repeat length(instr) {
            inch = instr[inidx];
            inpos = inch in asciichars;
            if inpos > 0 {
                insc = 31 + inpos;
                if insc > 64 and insc < 91 {
                    switch_costume "dot";
                    switch_costume inch;
                    if costume_number() == 1 {
                        insc += 32;
                    }
                    switch_costume "dot";
                }
                add insc to userbytes;
            }
            inidx += 1;
        }
        add 0 to userbytes;
        uidx = 1;
    }
    if io1 == 498 {
        idensect = io2 % 256;
    }
    if io1 == 499 {
        idesec = io2 % 256;
    }
    if io1 == 500 {
        idecyl = idecyl - idecyl % 256 + io2 % 256;
    }
    if io1 == 501 {
        idecyl = idecyl % 256 + io2 % 256 * 256;
    }
    if io1 == 502 {
        idedrv = floor(io2 / 16) % 2;
        idehead = io2 % 16;
    }
    if io1 == 503 {
        io3 = io2 % 256;
        if io3 == 32 or io3 == 33 {
            idelba = (idecyl * 16 + idehead) * 38 + (idesec - 1);
            if idensect == 0 {
                iderem = 256;
            }
            else {
                iderem = idensect;
            }
            idewmode = 0;
            idereadsec idelba;
            if floor(pics_irr / 64) % 2 == 0 {
                pics_irr += 64;
            }
            if floor(picm_irr / 4) % 2 == 0 {
                picm_irr += 4;
            }
        }
        elif io3 == 48 or io3 == 49 {
            idelba = (idecyl * 16 + idehead) * 38 + (idesec - 1);
            if idensect == 0 {
                iderem = 256;
            }
            else {
                iderem = idensect;
            }
            delete idebuf;
            repeat 512 {
                add 0 to idebuf;
            }
            idepos = 1;
            idewmode = 1;
            idestat = 88;
        }
        else {
            idestat = 80;
            if floor(pics_irr / 64) % 2 == 0 {
                pics_irr += 64;
            }
            if floor(picm_irr / 4) % 2 == 0 {
                picm_irr += 4;
            }
        }
    }
    if io1 == 496 and idewmode == 1 {
        if $sz == 2 {
            idebuf[idepos] = io2 % 256;
            idebuf[idepos + 1] = floor(io2 / 256) % 256;
            idepos += 2;
        }
        else {
            idebuf[idepos] = io2 % 256;
            idepos += 1;
        }
        if idepos > 512 {
            idewritesec idelba;
            iderem += -1;
            if iderem > 0 {
                idelba += 1;
                idepos = 1;
                idestat = 88;
            }
            else {
                idewmode = 0;
                idestat = 80;
            }
            if floor(pics_irr / 64) % 2 == 0 {
                pics_irr += 64;
            }
            if floor(picm_irr / 4) % 2 == 0 {
                picm_irr += 4;
            }
        }
    }
}
proc bootlinux {
    status = "Allocating 8MB RAM...";
    delete mem0;
    repeat 131072 {
        add 0 to mem0;
    }
    delete mem1;
    repeat 131072 {
        add 0 to mem1;
    }
    delete mem2;
    repeat 131072 {
        add 0 to mem2;
    }
    delete mem3;
    repeat 131072 {
        add 0 to mem3;
    }
    delete mem4;
    repeat 131072 {
        add 0 to mem4;
    }
    delete mem5;
    repeat 131072 {
        add 0 to mem5;
    }
    delete mem6;
    repeat 131072 {
        add 0 to mem6;
    }
    delete mem7;
    repeat 131072 {
        add 0 to mem7;
    }
    delete mem8;
    repeat 131072 {
        add 0 to mem8;
    }
    delete mem9;
    repeat 131072 {
        add 0 to mem9;
    }
    delete mem10;
    repeat 131072 {
        add 0 to mem10;
    }
    delete mem11;
    repeat 131072 {
        add 0 to mem11;
    }
    delete mem12;
    repeat 131072 {
        add 0 to mem12;
    }
    delete mem13;
    repeat 131072 {
        add 0 to mem13;
    }
    delete mem14;
    repeat 131072 {
        add 0 to mem14;
    }
    delete mem15;
    repeat 131072 {
        add 0 to mem15;
    }
    delete cellcache;
    repeat 2000 {
        add -1 to cellcache;
    }
    delete backbuf;
    repeat 2000 {
        add 1824 to backbuf;
    }
    delete dirtycells;
    delete kbdbuf;
    delete hdsecid;
    delete hdsecdata;
    delete hdslot;
    delete hdslotuse;
    repeat 16 {
        add -1 to hdslot;
        add 0 to hdslotuse;
    }
    delete hdcache;
    repeat 524288 {
        add 0 to hdcache;
    }
    delete hddict;
    hddictok = 0;
    hdclock = 0;
    status = "Loading Linux 0.11 Boot Sector...";
    loadbootchunk 0;
    k = 1;
    repeat 512 {
        wp8 31743 + k, chunkbuf[k];
        k += 1;
    }
    wp32 512, 1048986;
    wp8 526, 38;
    wp32 260, 512;
    i = 1;
    repeat 8 {
        regs[i] = 0;
        i += 1;
    }
    i = 1;
    repeat 6 {
        segs[i] = 0;
        segbase[i] = 0;
        seglim[i] = 65535;
        segflg[i] = 0;
        i += 1;
    }
    eip = 31744;
    eflags = 514;
    def32 = 0;
    cr0 = 0;
    cr2 = 0;
    cr3 = 0;
    tlbcurgen = 1;
    delete tlbgen;
    repeat 64 {
        add 0 to tlbgen;
    }
    picm_imr = 255;
    picm_irr = 0;
    picm_isr = 0;
    picm_step = 0;
    pics_imr = 255;
    pics_irr = 0;
    pics_isr = 0;
    pics_step = 0;
    ticks = 0;
    status = "Booting Linux 0.11 + GCC 1.40...";
}
proc decodemodrm {
    if not (cr0 < 2147483648) {
        va = pc % 4294967296;
        tvp = floor(va / 4096);
        if icgen == tlbcurgen and icvpage == tvp {
            pa = icppage + va % 4096;
            if pa < 524288 {
                val = mem0[floor(pa / 4) + 1];
                d = pow2[pa % 4 * 8 + 1];
                val = floor(val / d) % 256;
                pc += 1;
            }
            else {
                rp8 pa;
                pc += 1;
            }
        }
        else {
            f8;
        }
    }
    else {
        f8;
    }
    mod = floor(val / 64);
    reg = floor(val / 8) % 8;
    rm = val % 8;
    addr = 0;
    if mod < 3 {
        seg = segovr;
        if ad32 == 0 {
            if mod == 0 and rm == 6 {
                r16 pc;
                pc += 2;
                x1 = val;
                if seg < 0 {
                    seg = 3;
                }
            }
            else {
                x2 = regs[4] % 65536;
                x3 = regs[6] % 65536;
                x4 = regs[7] % 65536;
                x5 = regs[8] % 65536;
                if rm == 0 {
                    x1 = x2 + x4;
                }
                if rm == 1 {
                    x1 = x2 + x5;
                }
                if rm == 2 {
                    x1 = x3 + x4;
                }
                if rm == 3 {
                    x1 = x3 + x5;
                }
                if rm == 4 {
                    x1 = x4;
                }
                if rm == 5 {
                    x1 = x5;
                }
                if rm == 6 {
                    x1 = x3;
                }
                if rm == 7 {
                    x1 = x2;
                }
                if seg < 0 {
                    if rm == 2 or (rm == 3 or rm == 6) {
                        seg = 2;
                    }
                    else {
                        seg = 3;
                    }
                }
                if mod == 1 {
                    f8;
                    if val > 127 {
                        val += -256;
                    }
                    x1 += val;
                }
                if mod == 2 {
                    r16 pc;
                    pc += 2;
                    x1 += val;
                }
            }
            addr = (segbase[seg + 1] + x1 % 65536) % 4294967296;
        }
        else {
            if rm == 4 {
                f8;
                x2 = pow2[floor(val / 64) + 1];
                x3 = floor(val / 8) % 8;
                x4 = val % 8;
                if mod == 0 and x4 == 5 {
                    r32 pc;
                    pc += 4;
                    x1 = val;
                    if seg < 0 {
                        seg = 3;
                    }
                }
                else {
                    x1 = regs[x4 + 1];
                    if seg < 0 {
                        if x4 == 4 or x4 == 5 {
                            seg = 2;
                        }
                        else {
                            seg = 3;
                        }
                    }
                }
                if not (x3 == 4) {
                    x1 += regs[x3 + 1] * x2;
                }
            }
            elif mod == 0 and rm == 5 {
                r32 pc;
                pc += 4;
                x1 = val;
                if seg < 0 {
                    seg = 3;
                }
            }
            else {
                x1 = regs[rm + 1];
                if seg < 0 {
                    if rm == 5 {
                        seg = 2;
                    }
                    else {
                        seg = 3;
                    }
                }
            }
            if mod > 0 {
                if mod == 1 {
                    f8;
                    if val > 127 {
                        val += -256;
                    }
                    x1 += val;
                }
                else {
                    r32 pc;
                    pc += 4;
                    x1 += val;
                }
            }
            addr = (segbase[seg + 1] + x1 % 4294967296) % 4294967296;
        }
    }
}
proc rop va2 {
    if op32 == 1 {
        r32 $va2;
    }
    else {
        r16 $va2;
    }
}
proc wop va2, v {
    if op32 == 1 {
        w32 $va2, $v;
    }
    else {
        w16 $va2, $v;
    }
}
proc fetchimm {
    if op32 == 1 {
        r32 pc;
        pc += 4;
    }
    else {
        r16 pc;
        pc += 2;
    }
}
proc step32 {
    ticks += 1;
    ok = 0;
    if picm_irr > 0 {
        if floor(eflags / 512) % 2 == 1 {
            bitop picm_irr, 255 - picm_imr, 0, 8;
            if res > 0 {
                ir = 0;
                repeat 8 {
                    if ok == 0 and res % 2 == 1 {
                        picm_irr -= pow2[ir + 1];
                        if floor(picm_isr / pow2[ir + 1]) % 2 == 0 {
                            picm_isr += pow2[ir + 1];
                        }
                        if ir == 2 {
                            bitop pics_irr, 255 - pics_imr, 0, 8;
                            is = 0;
                            repeat 8 {
                                if ok == 0 and res % 2 == 1 {
                                    pics_irr -= pow2[is + 1];
                                    doint pics_base + is, 0, 0;
                                    ok = 1;
                                }
                                res = floor(res / 2);
                                is += 1;
                            }
                        }
                        else {
                            doint picm_base + ir, 0, 0;
                            ok = 1;
                        }
                    }
                    res = floor(res / 2);
                    ir += 1;
                }
            }
        }
    }
    if ok == 0 {
        sv0 = regs[1];
        sv1 = regs[2];
        sv2 = regs[3];
        sv3 = regs[4];
        sv4 = regs[5];
        sv5 = regs[6];
        sv6 = regs[7];
        sv7 = regs[8];
        seflags = eflags;
        pf = 0;
        op32 = def32;
        ad32 = def32;
        segovr = -1;
        rep = 0;
        pc = segbase[2] + eip;
        if not (cr0 < 2147483648) {
            va = pc % 4294967296;
            tvp = floor(va / 4096);
            if icgen == tlbcurgen and icvpage == tvp {
                pa = icppage + va % 4096;
                if pa < 524288 {
                    val = mem0[floor(pa / 4) + 1];
                    d = pow2[pa % 4 * 8 + 1];
                    val = floor(val / d) % 256;
                    pc += 1;
                }
                else {
                    rp8 pa;
                    pc += 1;
                }
            }
            else {
                f8;
            }
        }
        else {
            f8;
        }
        op = val;
        if pf == 0 and op in prefixes {
            ok = 1;
            until ok == 0 {
                if op == 102 {
                    op32 = 1 - op32;
                }
                elif op == 243 {
                    rep = 1;
                }
                elif op == 103 {
                    ad32 = 1 - ad32;
                }
                elif op == 46 {
                    segovr = 1;
                }
                elif op == 38 {
                    segovr = 0;
                }
                elif op == 54 {
                    segovr = 2;
                }
                elif op == 62 {
                    segovr = 3;
                }
                elif op == 100 {
                    segovr = 4;
                }
                elif op == 101 {
                    segovr = 5;
                }
                else {
                    rep = 2;
                }
                f8;
                op = val;
                if not (pf == 0 and op in prefixes) {
                    ok = 0;
                }
            }
        }
        ok = 0;
        if pf == 0 {
            if op > 135 and op < 140 {
                decodemodrm;
                if op == 137 {
                    if op32 == 1 {
                        val = regs[reg + 1];
                        if mod == 3 {
                            regs[rm + 1] = val;
                        }
                        else {
                            w32 addr, val;
                        }
                    }
                    else {
                        grop reg;
                        if mod == 3 {
                            srop rm, val;
                        }
                        else {
                            w16 addr, val;
                        }
                    }
                }
                elif op == 139 {
                    if op32 == 1 {
                        if mod == 3 {
                            regs[reg + 1] = regs[rm + 1];
                        }
                        else {
                            r32 addr;
                            if pf == 0 {
                                regs[reg + 1] = val;
                            }
                        }
                    }
                    else {
                        if mod == 3 {
                            grop rm;
                        }
                        else {
                            r16 addr;
                        }
                        if pf == 0 {
                            srop reg, val;
                        }
                    }
                }
                elif op == 136 {
                    gr8 reg;
                    if mod == 3 {
                        sr8 rm, val;
                    }
                    else {
                        w8 addr, val;
                    }
                }
                else {
                    if mod == 3 {
                        gr8 rm;
                    }
                    else {
                        r8 addr;
                    }
                    if pf == 0 {
                        sr8 reg, val;
                    }
                }
                ok = 1;
            }
            elif op == 132 or op == 133 or op < 60 and op % 8 < 4 {
                decodemodrm;
                x1 = op % 2;
                if x1 == 1 {
                    if op32 == 1 {
                        x2 = 32;
                        x3 = 4294967296;
                        x4 = 2147483648;
                    }
                    else {
                        x2 = 16;
                        x3 = 65536;
                        x4 = 32768;
                    }
                }
                else {
                    x2 = 8;
                    x3 = 256;
                    x4 = 128;
                }
                if op == 132 or op == 133 {
                    i = 4;
                    j = 0;
                }
                else {
                    i = floor(op / 8);
                    j = floor(op / 2) % 2;
                }
                if x1 == 1 {
                    if op32 == 1 {
                        x5 = regs[reg + 1];
                        if mod == 3 {
                            k = regs[rm + 1];
                        }
                        else {
                            r32 addr;
                            k = val;
                        }
                    }
                    else {
                        grop reg;
                        x5 = val;
                        if mod == 3 {
                            grop rm;
                            k = val;
                        }
                        else {
                            r16 addr;
                            k = val;
                        }
                    }
                }
                else {
                    gr8 reg;
                    x5 = val;
                    if mod == 3 {
                        gr8 rm;
                        k = val;
                    }
                    else {
                        r8 addr;
                        k = val;
                    }
                }
                if pf == 0 {
                    if j == 1 {
                        imm = x5;
                        x5 = k;
                        k = imm;
                    }
                    else {
                        imm = k;
                    }
                    cf = eflags % 2;
                    if i == 5 or i == 7 {
                        fsub k, x5, x3, x4;
                    }
                    elif i == 0 {
                        fadd k, x5, x3, x4;
                    }
                    elif i == 4 {
                        bitop k, x5, 0, x2;
                        flog res, x3, x4;
                    }
                    elif i == 1 {
                        bitop k, x5, 1, x2;
                        flog res, x3, x4;
                    }
                    elif i == 6 {
                        bitop k, x5, 2, x2;
                        flog res, x3, x4;
                    }
                    elif i == 2 {
                        fadd k, x5 + cf, x3, x4;
                    }
                    else {
                        fsub k, x5 + cf, x3, x4;
                    }
                    if not (i == 7) and (not (op == 132) and not (op == 133)) {
                        if x1 == 1 {
                            if op32 == 1 {
                                if j == 1 {
                                    regs[reg + 1] = res;
                                }
                                elif mod == 3 {
                                    regs[rm + 1] = res;
                                }
                                else {
                                    w32 addr, res;
                                }
                            }
                            elif j == 1 {
                                srop reg, res;
                            }
                            elif mod == 3 {
                                srop rm, res;
                            }
                            else {
                                w16 addr, res;
                            }
                        }
                        elif j == 1 {
                            sr8 reg, res;
                        }
                        elif mod == 3 {
                            sr8 rm, res;
                        }
                        else {
                            w8 addr, res;
                        }
                    }
                }
                ok = 1;
            }
            elif op > 79 and op < 88 {
                if op32 == 1 {
                    push32 regs[op - 80 + 1];
                }
                else {
                    grop op - 80;
                    push16 val;
                }
                ok = 1;
            }
            elif op > 87 and op < 96 {
                if op32 == 1 {
                    pop32;
                    if pf == 0 {
                        regs[op - 88 + 1] = val;
                    }
                }
                else {
                    pop16;
                    if pf == 0 {
                        srop op - 88, val;
                    }
                }
                ok = 1;
            }
            elif op == 235 or op > 111 and op < 128 {
                if not (cr0 < 2147483648) {
                    va = pc % 4294967296;
                    tvp = floor(va / 4096);
                    if icgen == tlbcurgen and icvpage == tvp {
                        pa = icppage + va % 4096;
                        if pa < 524288 {
                            val = mem0[floor(pa / 4) + 1];
                            d = pow2[pa % 4 * 8 + 1];
                            val = floor(val / d) % 256;
                            pc += 1;
                        }
                        else {
                            rp8 pa;
                            pc += 1;
                        }
                    }
                    else {
                        f8;
                    }
                }
                else {
                    f8;
                }
                if val > 127 {
                    val += -256;
                }
                x5 = val;
                if op == 235 {
                    ok = 1;
                }
                else {
                    checkcc op % 16;
                }
                if ok == 1 and pf == 0 {
                    x4 = pc - segbase[2];
                    if def32 == 1 {
                        x4 = (x4 + x5) % 4294967296;
                    }
                    else {
                        x4 = (x4 + x5) % 65536;
                    }
                    pc = segbase[2] + x4;
                }
                ok = 1;
            }
            elif op > 127 and op < 132 {
                decodemodrm;
                if op == 129 or op == 131 {
                    x1 = 1;
                    if op32 == 1 {
                        x2 = 32;
                        x3 = 4294967296;
                        x4 = 2147483648;
                    }
                    else {
                        x2 = 16;
                        x3 = 65536;
                        x4 = 32768;
                    }
                }
                else {
                    x1 = 0;
                    x2 = 8;
                    x3 = 256;
                    x4 = 128;
                }
                if x1 == 1 {
                    if op32 == 1 {
                        if mod == 3 {
                            val = regs[rm + 1];
                        }
                        else {
                            r32 addr;
                        }
                    }
                    elif mod == 3 {
                        grop rm;
                    }
                    else {
                        r16 addr;
                    }
                }
                elif mod == 3 {
                    gr8 rm;
                }
                else {
                    r8 addr;
                }
                x5 = val;
                if op == 129 {
                    if op32 == 1 {
                        r32 pc;
                        pc += 4;
                    }
                    else {
                        r16 pc;
                        pc += 2;
                    }
                }
                else {
                    f8;
                    if op == 131 and val > 127 {
                        if op32 == 1 {
                            val += 4294967040;
                        }
                        else {
                            val += 65280;
                        }
                    }
                }
                imm = val;
                if pf == 0 {
                    cf = eflags % 2;
                    if reg == 5 or reg == 7 {
                        fsub x5, imm, x3, x4;
                    }
                    elif reg == 0 {
                        fadd x5, imm, x3, x4;
                    }
                    elif reg == 4 {
                        bitop x5, imm, 0, x2;
                        flog res, x3, x4;
                    }
                    elif reg == 1 {
                        bitop x5, imm, 1, x2;
                        flog res, x3, x4;
                    }
                    elif reg == 6 {
                        bitop x5, imm, 2, x2;
                        flog res, x3, x4;
                    }
                    elif reg == 2 {
                        fadd x5, imm + cf, x3, x4;
                    }
                    else {
                        fsub x5, imm + cf, x3, x4;
                    }
                    if not (reg == 7) {
                        if x1 == 1 {
                            if op32 == 1 {
                                if mod == 3 {
                                    regs[rm + 1] = res;
                                }
                                else {
                                    w32 addr, res;
                                }
                            }
                            elif mod == 3 {
                                srop rm, res;
                            }
                            else {
                                w16 addr, res;
                            }
                        }
                        elif mod == 3 {
                            sr8 rm, res;
                        }
                        else {
                            w8 addr, res;
                        }
                    }
                }
                ok = 1;
            }
            elif op == 232 or op == 233 {
                if op32 == 1 {
                    r32 pc;
                    pc += 4;
                    x5 = val;
                    x4 = (pc - segbase[2]) % 4294967296;
                    if op == 232 {
                        push32 x4;
                    }
                    if pf == 0 {
                        pc = segbase[2] + (x4 + x5) % 4294967296;
                    }
                }
                else {
                    r16 pc;
                    pc += 2;
                    x5 = val;
                    x4 = (pc - segbase[2]) % 65536;
                    if op == 232 {
                        push16 x4;
                    }
                    if pf == 0 {
                        pc = segbase[2] + (x4 + x5) % 65536;
                    }
                }
                ok = 1;
            }
            elif op == 195 {
                if op32 == 1 {
                    pop32;
                }
                else {
                    pop16;
                }
                if pf == 0 {
                    pc = segbase[2] + val;
                }
                ok = 1;
            }
            elif op > 183 and op < 192 {
                if op32 == 1 {
                    r32 pc;
                    pc += 4;
                    if pf == 0 {
                        regs[op - 184 + 1] = val;
                    }
                }
                else {
                    r16 pc;
                    pc += 2;
                    if pf == 0 {
                        srop op - 184, val;
                    }
                }
                ok = 1;
            }
            elif op > 63 and op < 72 {
                i = op - 64;
                cf = eflags % 2;
                if op32 == 1 {
                    fadd regs[i + 1], 1, 4294967296, 2147483648;
                    regs[i + 1] = res;
                }
                else {
                    grop i;
                    fadd val, 1, 65536, 32768;
                    srop i, res;
                }
                eflags = eflags - eflags % 2 + cf;
                ok = 1;
            }
            elif op > 71 and op < 80 {
                i = op - 72;
                cf = eflags % 2;
                if op32 == 1 {
                    fsub regs[i + 1], 1, 4294967296, 2147483648;
                    regs[i + 1] = res;
                }
                else {
                    grop i;
                    fsub val, 1, 65536, 32768;
                    srop i, res;
                }
                eflags = eflags - eflags % 2 + cf;
                ok = 1;
            }
            elif op == 141 {
                decodemodrm;
                if pf == 0 {
                    srop reg, addr - segbase[seg + 1];
                }
                ok = 1;
            }
            elif op == 198 or op == 199 {
                decodemodrm;
                if op == 198 {
                    f8;
                    if pf == 0 {
                        if mod == 3 {
                            sr8 rm, val;
                        }
                        else {
                            w8 addr, val;
                        }
                    }
                }
                else {
                    fetchimm;
                    if pf == 0 {
                        if mod == 3 {
                            srop rm, val;
                        }
                        else {
                            wop addr, val;
                        }
                    }
                }
                ok = 1;
            }
            elif op == 192 or op == 193 or (op == 208 or op == 209 or (op == 210 or op == 211)) {
                decodemodrm;
                if op == 192 or op == 193 {
                    f8;
                    imm = val % 32;
                }
                elif op == 208 or op == 209 {
                    imm = 1;
                }
                else {
                    imm = regs[2] % 32;
                }
                if op == 192 or (op == 208 or op == 210) {
                    x1 = 0;
                    x2 = 8;
                    x3 = 256;
                    x4 = 128;
                }
                else {
                    x1 = 1;
                    if op32 == 1 {
                        x2 = 32;
                        x3 = 4294967296;
                        x4 = 2147483648;
                    }
                    else {
                        x2 = 16;
                        x3 = 65536;
                        x4 = 32768;
                    }
                }
                if x1 == 1 {
                    if mod == 3 {
                        grop rm;
                    }
                    else {
                        rop addr;
                    }
                }
                elif mod == 3 {
                    gr8 rm;
                }
                else {
                    r8 addr;
                }
                x5 = val;
                if pf == 0 and imm > 0 {
                    res = x5;
                    if reg == 4 {
                        res = x5 * pow2[imm + 1] % x3;
                    }
                    if reg == 5 {
                        res = floor(x5 / pow2[imm + 1]);
                    }
                    if reg == 7 {
                        k = x5;
                        if not (k < x4) {
                            k += -1 * x3;
                        }
                        res = floor(k / pow2[imm + 1]) % x3;
                    }
                    if reg == 0 {
                        k = imm % x2;
                        if k > 0 {
                            res = (x5 * pow2[k + 1] + floor(x5 / pow2[x2 - k + 1])) % x3;
                        }
                    }
                    if reg == 1 {
                        k = imm % x2;
                        if k > 0 {
                            res = (floor(x5 / pow2[k + 1]) + x5 * pow2[x2 - k + 1]) % x3;
                        }
                    }
                    if reg == 2 {
                        repeat imm {
                            cf = not (res < x4);
                            res = (res * 2 + eflags % 2) % x3;
                            eflags = eflags - eflags % 2 + cf;
                        }
                    }
                    if reg == 3 {
                        repeat imm {
                            cf = res % 2;
                            res = floor(res / 2) + eflags % 2 * x4;
                            eflags = eflags - eflags % 2 + cf;
                        }
                    }
                    if not (reg == 2) and not (reg == 3) {
                        flog res, x3, x4;
                    }
                    if mod == 3 {
                        if x1 == 1 {
                            srop rm, res;
                        }
                        else {
                            sr8 rm, res;
                        }
                    }
                    elif x1 == 1 {
                        wop addr, res;
                    }
                    else {
                        w8 addr, res;
                    }
                }
                ok = 1;
            }
            elif op == 168 or op == 169 or op < 62 and (op % 8 == 4 or op % 8 == 5) {
                x1 = op % 2;
                if x1 == 1 {
                    fetchimm;
                    imm = val;
                    grop 0;
                    x5 = val;
                    if op32 == 1 {
                        x2 = 32;
                        x3 = 4294967296;
                        x4 = 2147483648;
                    }
                    else {
                        x2 = 16;
                        x3 = 65536;
                        x4 = 32768;
                    }
                }
                else {
                    f8;
                    imm = val;
                    x5 = regs[1] % 256;
                    x2 = 8;
                    x3 = 256;
                    x4 = 128;
                }
                if op == 168 or op == 169 {
                    i = 4;
                }
                else {
                    i = floor(op / 8);
                }
                if pf == 0 {
                    cf = eflags % 2;
                    if i == 0 {
                        fadd x5, imm, x3, x4;
                    }
                    if i == 2 {
                        fadd x5, imm + cf, x3, x4;
                    }
                    if i == 5 or i == 7 {
                        fsub x5, imm, x3, x4;
                    }
                    if i == 3 {
                        fsub x5, imm + cf, x3, x4;
                    }
                    if i == 1 {
                        bitop x5, imm, 1, x2;
                        flog res, x3, x4;
                    }
                    if i == 4 {
                        bitop x5, imm, 0, x2;
                        flog res, x3, x4;
                    }
                    if i == 6 {
                        bitop x5, imm, 2, x2;
                        flog res, x3, x4;
                    }
                    if not (i == 7) and (not (op == 168) and not (op == 169)) {
                        if x1 == 1 {
                            srop 0, res;
                        }
                        else {
                            sr8 0, res;
                        }
                    }
                }
                ok = 1;
            }
            elif op > 163 and op < 168 or op > 169 and op < 176 {
                if floor(eflags / 1024) % 2 == 1 {
                    x1 = -1;
                }
                else {
                    x1 = 1;
                }
                if segovr < 0 {
                    x2 = segbase[4];
                }
                else {
                    x2 = segbase[segovr + 1];
                }
                if op % 2 == 1 {
                    if op32 == 1 {
                        x3 = 4;
                        x4 = 4294967296;
                        x5 = 2147483648;
                    }
                    else {
                        x3 = 2;
                        x4 = 65536;
                        x5 = 32768;
                    }
                }
                else {
                    x3 = 1;
                    x4 = 256;
                    x5 = 128;
                }
                if rep > 0 {
                    cnt = regs[2];
                    if ad32 == 0 {
                        cnt %= 65536;
                    }
                }
                else {
                    cnt = 1;
                }
                if op == 171 and (op32 == 1 and ad32 == 1) {
                    k = regs[1];
                    j = regs[8];
                    imm = segbase[1];
                    x5 = x1 * 4;
                    until not (cnt > 0) or pf == 1 {
                        w32 imm + j, k;
                        if pf == 0 {
                            j = (j + x5) % 4294967296;
                            cnt += -1;
                        }
                    }
                    if pf == 0 {
                        regs[8] = j;
                        if rep > 0 {
                            regs[2] = cnt;
                        }
                    }
                }
                elif op == 165 and (op32 == 1 and ad32 == 1) {
                    i = regs[7];
                    j = regs[8];
                    imm = segbase[1];
                    x5 = x1 * 4;
                    until not (cnt > 0) or pf == 1 {
                        r32 x2 + i;
                        if pf == 0 {
                            w32 imm + j, val;
                        }
                        if pf == 0 {
                            i = (i + x5) % 4294967296;
                            j = (j + x5) % 4294967296;
                            cnt += -1;
                        }
                    }
                    if pf == 0 {
                        regs[7] = i;
                        regs[8] = j;
                        if rep > 0 {
                            regs[2] = cnt;
                        }
                    }
                }
                else {
                    until not (cnt > 0) or pf == 1 {
                        i = regs[7];
                        j = regs[8];
                        if ad32 == 0 {
                            i %= 65536;
                            j %= 65536;
                        }
                        if op == 164 or op == 165 {
                            if x3 == 1 {
                                r8 x2 + i;
                                if pf == 0 {
                                    w8 segbase[1] + j, val;
                                }
                            }
                            else {
                                rop x2 + i;
                                if pf == 0 {
                                    wop segbase[1] + j, val;
                                }
                            }
                            if pf == 0 {
                                if ad32 == 1 {
                                    regs[7] = (i + x1 * x3) % 4294967296;
                                    regs[8] = (j + x1 * x3) % 4294967296;
                                }
                                else {
                                    sr16 6, i + x1 * x3;
                                    sr16 7, j + x1 * x3;
                                }
                            }
                        }
                        elif op == 170 or op == 171 {
                            if x3 == 1 {
                                w8 segbase[1] + j, regs[1] % 256;
                            }
                            else {
                                grop 0;
                                wop segbase[1] + j, val;
                            }
                            if pf == 0 {
                                if ad32 == 1 {
                                    regs[8] = (j + x1 * x3) % 4294967296;
                                }
                                else {
                                    sr16 7, j + x1 * x3;
                                }
                            }
                        }
                        elif op == 172 or op == 173 {
                            if x3 == 1 {
                                r8 x2 + i;
                                if pf == 0 {
                                    sr8 0, val;
                                }
                            }
                            else {
                                rop x2 + i;
                                if pf == 0 {
                                    srop 0, val;
                                }
                            }
                            if pf == 0 {
                                if ad32 == 1 {
                                    regs[7] = (i + x1 * x3) % 4294967296;
                                }
                                else {
                                    sr16 6, i + x1 * x3;
                                }
                            }
                        }
                        elif op == 174 or op == 175 {
                            if x3 == 1 {
                                r8 segbase[1] + j;
                                k = regs[1] % 256;
                            }
                            else {
                                rop segbase[1] + j;
                                imm = val;
                                grop 0;
                                k = val;
                                val = imm;
                            }
                            if pf == 0 {
                                fsub k, val, x4, x5;
                                if ad32 == 1 {
                                    regs[8] = (j + x1 * x3) % 4294967296;
                                }
                                else {
                                    sr16 7, j + x1 * x3;
                                }
                            }
                        }
                        else {
                            if x3 == 1 {
                                r8 x2 + i;
                                k = val;
                                if pf == 0 {
                                    r8 segbase[1] + j;
                                }
                            }
                            else {
                                rop x2 + i;
                                k = val;
                                if pf == 0 {
                                    rop segbase[1] + j;
                                }
                            }
                            if pf == 0 {
                                fsub k, val, x4, x5;
                                if ad32 == 1 {
                                    regs[7] = (i + x1 * x3) % 4294967296;
                                    regs[8] = (j + x1 * x3) % 4294967296;
                                }
                                else {
                                    sr16 6, i + x1 * x3;
                                    sr16 7, j + x1 * x3;
                                }
                            }
                        }
                        if pf == 0 {
                            cnt += -1;
                            if rep > 0 {
                                if ad32 == 1 {
                                    regs[2] = cnt;
                                }
                                else {
                                    sr16 1, cnt;
                                }
                                if op == 166 or (op == 167 or (op == 174 or op == 175)) {
                                    if rep == 1 and floor(eflags / 64) % 2 == 0 {
                                        cnt = 0;
                                    }
                                    if rep == 2 and floor(eflags / 64) % 2 == 1 {
                                        cnt = 0;
                                    }
                                }
                            }
                        }
                    }
                }
                ok = 1;
            }
            elif op == 104 or op == 106 {
                if op == 104 {
                    fetchimm;
                }
                else {
                    f8;
                    if val > 127 {
                        val += 4294967040;
                    }
                }
                if pf == 0 {
                    pushop val;
                }
                ok = 1;
            }
            elif op == 254 or op == 255 {
                decodemodrm;
                if op == 254 {
                    x1 = 0;
                    x3 = 256;
                    x4 = 128;
                }
                else {
                    x1 = 1;
                    if op32 == 1 {
                        x3 = 4294967296;
                        x4 = 2147483648;
                    }
                    else {
                        x3 = 65536;
                        x4 = 32768;
                    }
                }
                if not (reg == 5) {
                    if x1 == 1 {
                        if mod == 3 {
                            grop rm;
                        }
                        else {
                            rop addr;
                        }
                    }
                    elif mod == 3 {
                        gr8 rm;
                    }
                    else {
                        r8 addr;
                    }
                    x5 = val;
                }
                if pf == 0 {
                    if reg == 0 or reg == 1 {
                        cf = eflags % 2;
                        if reg == 0 {
                            fadd x5, 1, x3, x4;
                        }
                        else {
                            fsub x5, 1, x3, x4;
                        }
                        eflags = eflags - eflags % 2 + cf;
                        if mod == 3 {
                            if x1 == 1 {
                                srop rm, res;
                            }
                            else {
                                sr8 rm, res;
                            }
                        }
                        elif x1 == 1 {
                            wop addr, res;
                        }
                        else {
                            w8 addr, res;
                        }
                    }
                    if reg == 2 {
                        pushop pc - segbase[2];
                        if pf == 0 {
                            pc = segbase[2] + x5;
                        }
                    }
                    if reg == 4 {
                        pc = segbase[2] + x5;
                    }
                    if reg == 5 {
                        rop addr;
                        x5 = val;
                        if op32 == 1 {
                            r16 addr + 4;
                        }
                        else {
                            r16 addr + 2;
                        }
                        x4 = val;
                        if pf == 0 {
                            rp32 gdtrbase + (x4 - x4 % 8 + 4);
                            k = floor(val / 256) % 32;
                            if floor(x4 / 4) % 2 == 0 and (k == 9 or k == 11) {
                                eip = pc - segbase[2];
                                switchtss x4;
                                pc = segbase[2] + eip;
                            }
                            else {
                                loadseg 1, x4;
                                pc = segbase[2] + x5;
                            }
                        }
                    }
                    if reg == 6 {
                        pushop x5;
                    }
                }
                ok = 1;
            }
            elif op == 15 {
                f8;
                op2 = val;
                if op2 == 160 {
                    pushop segs[5];
                }
                if op2 == 168 {
                    pushop segs[6];
                }
                if op2 == 161 or op2 == 169 {
                    popop;
                    if pf == 0 {
                        if op2 == 161 {
                            loadseg 4, val;
                        }
                        else {
                            loadseg 5, val;
                        }
                    }
                }
                if op2 == 1 {
                    decodemodrm;
                    if reg == 2 {
                        r16 addr;
                        gdtrlim = val;
                        r32 addr + 2;
                        gdtrbase = val;
                    }
                    if reg == 3 {
                        r16 addr;
                        idtrlim = val;
                        r32 addr + 2;
                        idtrbase = val;
                    }
                    if reg == 6 {
                        if mod == 3 {
                            val = regs[rm + 1] % 65536;
                        }
                        else {
                            r16 addr;
                        }
                        cr0 = cr0 - cr0 % 65536 + val;
                        if cr0 % 2 == 1 and floor(segflg[2] / 16384) % 2 == 1 {
                            def32 = 1;
                        }
                        else {
                            def32 = 0;
                        }
                    }
                    if reg == 4 {
                        if mod == 3 {
                            srop rm, cr0 % 65536;
                        }
                        else {
                            w16 addr, cr0 % 65536;
                        }
                    }
                }
                if op2 == 0 {
                    decodemodrm;
                    if mod == 3 {
                        val = regs[rm + 1] % 65536;
                    }
                    else {
                        r16 addr;
                    }
                    x5 = val;
                    if reg == 2 {
                        if x5 < 4 {
                            ldtrsel = 0;
                            ldtrbase = 0;
                        }
                        else {
                            ldtrsel = x5;
                            x3 = gdtrbase + (x5 - x5 % 8);
                            r32 x3;
                            x4 = val;
                            r32 x3 + 4;
                            ldtrbase = floor(x4 / 65536) + (val % 256 * 65536 + floor(val / 16777216) * 16777216);
                        }
                    }
                    if reg == 3 {
                        trsel = x5;
                        x3 = gdtrbase + (x5 - x5 % 8);
                        r32 x3;
                        x4 = val;
                        r32 x3 + 4;
                        trbase = floor(x4 / 65536) + (val % 256 * 65536 + floor(val / 16777216) * 16777216);
                    }
                }
                if op2 == 3 {
                    decodemodrm;
                    if mod == 3 {
                        val = regs[rm + 1] % 65536;
                    }
                    else {
                        r16 addr;
                    }
                    x5 = val;
                    if floor(x5 / 4) % 2 == 1 {
                        x3 = ldtrbase;
                    }
                    else {
                        x3 = gdtrbase;
                    }
                    x3 += x5 - x5 % 8;
                    r32 x3;
                    x4 = val;
                    r32 x3 + 4;
                    k = x4 % 65536 + floor(val / 65536) % 16 * 65536;
                    if floor(val / 8388608) % 2 == 1 {
                        k = k * 4096 + 4095;
                    }
                    srop reg, k;
                    if floor(eflags / 64) % 2 == 0 {
                        eflags += 64;
                    }
                }
                if op2 == 32 or op2 == 34 {
                    decodemodrm;
                    if op2 == 32 {
                        if reg == 0 {
                            regs[rm + 1] = cr0;
                        }
                        if reg == 2 {
                            regs[rm + 1] = cr2;
                        }
                        if reg == 3 {
                            regs[rm + 1] = cr3;
                        }
                    }
                    else {
                        x5 = regs[rm + 1];
                        if reg == 0 {
                            cr0 = x5;
                            tlbcurgen += 1;
                            if cr0 % 2 == 1 and floor(segflg[2] / 16384) % 2 == 1 {
                                def32 = 1;
                            }
                            else {
                                def32 = 0;
                            }
                        }
                        if reg == 2 {
                            cr2 = x5;
                        }
                        if reg == 3 {
                            cr3 = x5;
                            tlbcurgen += 1;
                        }
                    }
                }
                if op2 > 127 and op2 < 144 {
                    fetchimm;
                    x5 = val;
                    checkcc op2 % 16;
                    if ok == 1 and pf == 0 {
                        x4 = pc - segbase[2];
                        if op32 == 1 {
                            x4 = (x4 + x5) % 4294967296;
                        }
                        else {
                            x4 = (x4 + x5) % 65536;
                        }
                        pc = segbase[2] + x4;
                    }
                }
                if op2 > 143 and op2 < 160 {
                    decodemodrm;
                    checkcc op2 % 16;
                    if mod == 3 {
                        sr8 rm, ok;
                    }
                    else {
                        w8 addr, ok;
                    }
                }
                if op2 == 178 or (op2 == 180 or op2 == 181) {
                    decodemodrm;
                    rop addr;
                    x5 = val;
                    if op32 == 1 {
                        r16 addr + 4;
                    }
                    else {
                        r16 addr + 2;
                    }
                    if pf == 0 {
                        srop reg, x5;
                        if op2 == 178 {
                            loadseg 2, val;
                        }
                        if op2 == 180 {
                            loadseg 4, val;
                        }
                        if op2 == 181 {
                            loadseg 5, val;
                        }
                    }
                }
                if op2 == 182 or (op2 == 183 or (op2 == 190 or op2 == 191)) {
                    decodemodrm;
                    if op2 == 182 or op2 == 190 {
                        if mod == 3 {
                            gr8 rm;
                        }
                        else {
                            r8 addr;
                        }
                        if op2 == 190 and val > 127 {
                            val += 4294967040;
                        }
                    }
                    else {
                        if mod == 3 {
                            val = regs[rm + 1] % 65536;
                        }
                        else {
                            r16 addr;
                        }
                        if op2 == 191 and val > 32767 {
                            val += 4294901760;
                        }
                    }
                    if pf == 0 {
                        srop reg, val;
                    }
                }
                if op2 == 175 {
                    decodemodrm;
                    if mod == 3 {
                        grop rm;
                    }
                    else {
                        rop addr;
                    }
                    if pf == 0 {
                        x5 = val;
                        grop reg;
                        x4 = val;
                        if op32 == 1 {
                            if not (x5 < 2147483648) {
                                x5 += -4294967296;
                            }
                            if not (x4 < 2147483648) {
                                x4 += -4294967296;
                            }
                            srop reg, x5 * x4 % 4294967296;
                        }
                        else {
                            if x5 > 32767 {
                                x5 += -65536;
                            }
                            if x4 > 32767 {
                                x4 += -65536;
                            }
                            srop reg, x5 * x4 % 65536;
                        }
                    }
                }
                if op2 == 163 or (op2 == 171 or (op2 == 179 or (op2 == 187 or op2 == 186))) {
                    decodemodrm;
                    if op2 == 186 {
                        f8;
                        x5 = val;
                        x4 = reg;
                    }
                    else {
                        grop reg;
                        x5 = val;
                        if not (x5 < 2147483648) {
                            x5 += -4294967296;
                        }
                        if op2 == 163 {
                            x4 = 4;
                        }
                        elif op2 == 171 {
                            x4 = 5;
                        }
                        elif op2 == 179 {
                            x4 = 6;
                        }
                        else {
                            x4 = 7;
                        }
                    }
                    if mod == 3 {
                        k = x5 % 32;
                        grop rm;
                        i = val;
                        j = pow2[k + 1];
                        cf = floor(i / j) % 2;
                        if x4 == 5 and cf == 0 {
                            srop rm, i + j;
                        }
                        if x4 == 6 and cf == 1 {
                            srop rm, i - j;
                        }
                        if x4 == 7 {
                            if cf == 1 {
                                srop rm, i - j;
                            }
                            else {
                                srop rm, i + j;
                            }
                        }
                        eflags = eflags - eflags % 2 + cf;
                    }
                    else {
                        k = x5 % 8;
                        addr += floor(x5 / 8);
                        r8 addr;
                        i = val;
                        if pf == 0 {
                            j = pow2[k + 1];
                            cf = floor(i / j) % 2;
                            if x4 == 5 and cf == 0 {
                                w8 addr, i + j;
                            }
                            if x4 == 6 and cf == 1 {
                                w8 addr, i - j;
                            }
                            if x4 == 7 {
                                if cf == 1 {
                                    w8 addr, i - j;
                                }
                                else {
                                    w8 addr, i + j;
                                }
                            }
                            eflags = eflags - eflags % 2 + cf;
                        }
                    }
                }
                if op2 == 188 or op2 == 189 {
                    decodemodrm;
                    if mod == 3 {
                        grop rm;
                    }
                    else {
                        rop addr;
                    }
                    x5 = val;
                    if pf == 0 {
                        if x5 == 0 {
                            if floor(eflags / 64) % 2 == 0 {
                                eflags += 64;
                            }
                        }
                        else {
                            if floor(eflags / 64) % 2 == 1 {
                                eflags += -64;
                            }
                            k = 0;
                            if op2 == 188 {
                                until x5 % 2 == 1 {
                                    x5 = floor(x5 / 2);
                                    k += 1;
                                }
                            }
                            else {
                                i = 0;
                                repeat 32 {
                                    if x5 % 2 == 1 {
                                        k = i;
                                    }
                                    x5 = floor(x5 / 2);
                                    i += 1;
                                }
                            }
                            srop reg, k;
                        }
                    }
                }
                if op2 == 164 or (op2 == 165 or (op2 == 172 or op2 == 173)) {
                    decodemodrm;
                    if op2 == 164 or op2 == 172 {
                        f8;
                        k = val % 32;
                    }
                    else {
                        k = regs[2] % 32;
                    }
                    if mod == 3 {
                        grop rm;
                    }
                    else {
                        rop addr;
                    }
                    x5 = val;
                    if pf == 0 and k > 0 {
                        grop reg;
                        x4 = val;
                        if op32 == 1 {
                            x2 = 32;
                            x3 = 4294967296;
                            i = 2147483648;
                        }
                        else {
                            x2 = 16;
                            x3 = 65536;
                            i = 32768;
                        }
                        if op2 == 164 or op2 == 165 {
                            res = (x5 * pow2[k + 1] + floor(x4 / pow2[x2 - k + 1])) % x3;
                        }
                        else {
                            res = (floor(x5 / pow2[k + 1]) + x4 * pow2[x2 - k + 1]) % x3;
                        }
                        flog res, x3, i;
                        if mod == 3 {
                            srop rm, res;
                        }
                        else {
                            wop addr, res;
                        }
                    }
                }
                ok = 1;
            }
            elif op == 144 or (op == 244 or (op == 250 or (op == 251 or (op == 252 or (op == 253 or (op == 248 or (op == 249 or op == 245))))))) {
                if op == 250 {
                    if floor(eflags / 512) % 2 == 1 {
                        eflags += -512;
                    }
                }
                if op == 251 {
                    if floor(eflags / 512) % 2 == 0 {
                        eflags += 512;
                    }
                }
                if op == 252 {
                    if floor(eflags / 1024) % 2 == 1 {
                        eflags += -1024;
                    }
                }
                if op == 253 {
                    if floor(eflags / 1024) % 2 == 0 {
                        eflags += 1024;
                    }
                }
                if op == 248 {
                    eflags -= eflags % 2;
                }
                if op == 249 {
                    if eflags % 2 == 0 {
                        eflags += 1;
                    }
                }
                if op == 245 {
                    if eflags % 2 == 1 {
                        eflags += -1;
                    }
                    else {
                        eflags += 1;
                    }
                }
                ok = 1;
            }
            elif op > 175 and op < 184 {
                f8;
                if pf == 0 {
                    sr8 op - 176, val;
                }
                ok = 1;
            }
            elif op > 159 and op < 164 {
                if ad32 == 1 {
                    r32 pc;
                    pc += 4;
                }
                else {
                    r16 pc;
                    pc += 2;
                }
                if segovr < 0 {
                    seg = 3;
                }
                else {
                    seg = segovr;
                }
                addr = (segbase[seg + 1] + val) % 4294967296;
                if pf == 0 {
                    if op == 160 {
                        r8 addr;
                        if pf == 0 {
                            sr8 0, val;
                        }
                    }
                    if op == 161 {
                        rop addr;
                        if pf == 0 {
                            srop 0, val;
                        }
                    }
                    if op == 162 {
                        w8 addr, regs[1] % 256;
                    }
                    if op == 163 {
                        grop 0;
                        wop addr, val;
                    }
                }
                ok = 1;
            }
            elif op == 246 or op == 247 {
                decodemodrm;
                if op == 246 {
                    x1 = 0;
                    x2 = 8;
                    x3 = 256;
                    x4 = 128;
                }
                else {
                    x1 = 1;
                    if op32 == 1 {
                        x2 = 32;
                        x3 = 4294967296;
                        x4 = 2147483648;
                    }
                    else {
                        x2 = 16;
                        x3 = 65536;
                        x4 = 32768;
                    }
                }
                if x1 == 1 {
                    if mod == 3 {
                        grop rm;
                    }
                    else {
                        rop addr;
                    }
                }
                elif mod == 3 {
                    gr8 rm;
                }
                else {
                    r8 addr;
                }
                x5 = val;
                if pf == 0 {
                    if reg == 0 {
                        if x1 == 1 {
                            fetchimm;
                        }
                        else {
                            f8;
                        }
                        if pf == 0 {
                            bitop x5, val, 0, x2;
                            flog res, x3, x4;
                        }
                    }
                    if reg == 2 or reg == 3 {
                        if reg == 2 {
                            res = x3 - 1 - x5;
                        }
                        else {
                            fsub 0, x5, x3, x4;
                        }
                        if mod == 3 {
                            if x1 == 1 {
                                srop rm, res;
                            }
                            else {
                                sr8 rm, res;
                            }
                        }
                        elif x1 == 1 {
                            wop addr, res;
                        }
                        else {
                            w8 addr, res;
                        }
                    }
                    if reg == 4 or reg == 5 {
                        if x1 == 0 {
                            k = regs[1] % 256;
                            if reg == 5 {
                                if k > 127 {
                                    k += -256;
                                }
                                if x5 > 127 {
                                    x5 += -256;
                                }
                            }
                            sr16 0, k * x5;
                        }
                        else {
                            grop 0;
                            k = val;
                            if reg == 5 {
                                if not (k < x4) {
                                    k += -1 * x3;
                                }
                                if not (x5 < x4) {
                                    x5 += -1 * x3;
                                }
                            }
                            if op32 == 0 {
                                imm = k * x5;
                                sr16 0, imm % 65536;
                                sr16 2, floor(imm / 65536);
                            }
                            else {
                                i = k % 65536;
                                j = floor(k / 65536);
                                a = x5 % 65536;
                                b = floor(x5 / 65536);
                                c = i * a;
                                d = i * b + j * a;
                                e = c + d % 65536 * 65536;
                                regs[1] = e % 4294967296;
                                regs[3] = (j * b + floor(d / 65536) + floor(e / 4294967296)) % 4294967296;
                            }
                        }
                    }
                    if reg == 6 or reg == 7 {
                        if x1 == 0 {
                            k = regs[1] % 65536;
                            if reg == 7 {
                                if k > 32767 {
                                    k += -65536;
                                }
                                if x5 > 127 {
                                    x5 += -256;
                                }
                            }
                            i = k - x5 * floor(k / x5);
                            j = floor(k / x5);
                            if reg == 7 and not (i == 0) {
                                if k < 0 {
                                    if x5 > 0 {
                                        j += 1;
                                        i += -1 * x5;
                                    }
                                }
                            }
                            sr16 0, j % 256 + i % 256 * 256;
                        }
                        else {
                            grop 2;
                            a = val;
                            grop 0;
                            b = val;
                            if reg == 7 {
                                if not (a < x4) {
                                    a += -1 * x3;
                                }
                                if not (x5 < x4) {
                                    x5 += -1 * x3;
                                }
                            }
                            k = a * x3 + b;
                            if k < 0 {
                                if x5 < 0 {
                                    j = floor(-1 * k / (-1 * x5));
                                }
                                else {
                                    j = -1 * floor(-1 * k / x5);
                                }
                            }
                            elif x5 < 0 {
                                j = -1 * floor(k / (-1 * x5));
                            }
                            else {
                                j = floor(k / x5);
                            }
                            i = k - j * x5;
                            srop 0, j;
                            srop 2, i;
                        }
                    }
                }
                ok = 1;
            }
            elif op == 201 {
                if op32 == 1 {
                    regs[5] = regs[6];
                }
                else {
                    sr16 4, regs[6];
                }
                popop;
                if pf == 0 {
                    srop 5, val;
                }
                ok = 1;
            }
            elif op > 223 and op < 228 {
                f8;
                if val > 127 {
                    val += -256;
                }
                x5 = val;
                x3 = regs[2];
                if ad32 == 0 {
                    x3 %= 65536;
                }
                if op == 227 {
                    if x3 == 0 {
                        ok = 1;
                    }
                    else {
                        ok = 0;
                    }
                }
                else {
                    if ad32 == 1 {
                        x3 = (x3 - 1) % 4294967296;
                        regs[2] = x3;
                    }
                    else {
                        x3 = (x3 - 1) % 65536;
                        sr16 1, x3;
                    }
                    ok = 0;
                    if not (x3 == 0) {
                        if op == 226 {
                            ok = 1;
                        }
                        if op == 225 and floor(eflags / 64) % 2 == 1 {
                            ok = 1;
                        }
                        if op == 224 and floor(eflags / 64) % 2 == 0 {
                            ok = 1;
                        }
                    }
                }
                if ok == 1 and pf == 0 {
                    x4 = pc - segbase[2];
                    if def32 == 1 {
                        x4 = (x4 + x5) % 4294967296;
                    }
                    else {
                        x4 = (x4 + x5) % 65536;
                    }
                    pc = segbase[2] + x4;
                }
                ok = 1;
            }
            elif op > 227 and op < 232 or op > 235 and op < 240 {
                if op < 232 {
                    f8;
                    x2 = val;
                }
                else {
                    x2 = regs[3] % 65536;
                }
                if op % 2 == 1 {
                    if op32 == 1 {
                        x3 = 4;
                    }
                    else {
                        x3 = 2;
                    }
                }
                else {
                    x3 = 1;
                }
                if pf == 0 {
                    if op == 228 or (op == 229 or (op == 236 or op == 237)) {
                        ioin x2, x3;
                        if x3 == 1 {
                            sr8 0, val;
                        }
                        else {
                            srop 0, val;
                        }
                    }
                    else {
                        if x3 == 1 {
                            val = regs[1] % 256;
                        }
                        else {
                            grop 0;
                        }
                        ioout x2, val, x3;
                    }
                }
                ok = 1;
            }
            elif op > 107 and op < 112 {
                x2 = regs[3] % 65536;
                if op % 2 == 1 {
                    if op32 == 1 {
                        x3 = 4;
                    }
                    else {
                        x3 = 2;
                    }
                }
                else {
                    x3 = 1;
                }
                if floor(eflags / 1024) % 2 == 1 {
                    x1 = -1;
                }
                else {
                    x1 = 1;
                }
                if rep > 0 {
                    cnt = regs[2];
                    if ad32 == 0 {
                        cnt %= 65536;
                    }
                }
                else {
                    cnt = 1;
                }
                until not (cnt > 0) or pf == 1 {
                    if op < 110 {
                        j = regs[8];
                        if ad32 == 0 {
                            j %= 65536;
                        }
                        ioin x2, x3;
                        if x3 == 1 {
                            w8 segbase[1] + j, val;
                        }
                        else {
                            wop segbase[1] + j, val;
                        }
                        if pf == 0 {
                            if ad32 == 1 {
                                regs[8] = (j + x1 * x3) % 4294967296;
                            }
                            else {
                                sr16 7, j + x1 * x3;
                            }
                        }
                    }
                    else {
                        i = regs[7];
                        if ad32 == 0 {
                            i %= 65536;
                        }
                        if segovr < 0 {
                            k = segbase[4];
                        }
                        else {
                            k = segbase[segovr + 1];
                        }
                        if x3 == 1 {
                            r8 k + i;
                        }
                        else {
                            rop k + i;
                        }
                        if pf == 0 {
                            ioout x2, val, x3;
                            if ad32 == 1 {
                                regs[7] = (i + x1 * x3) % 4294967296;
                            }
                            else {
                                sr16 6, i + x1 * x3;
                            }
                        }
                    }
                    cnt += -1;
                    if rep > 0 {
                        if ad32 == 1 {
                            regs[2] = cnt;
                        }
                        else {
                            sr16 1, cnt;
                        }
                    }
                }
                ok = 1;
            }
            elif op == 194 {
                r16 pc;
                pc += 2;
                x5 = val;
                popop;
                if pf == 0 {
                    if cr0 % 2 == 1 and floor(segflg[3] / 16384) % 2 == 1 {
                        regs[5] = (regs[5] + x5) % 4294967296;
                    }
                    else {
                        sr16 4, regs[5] + x5;
                    }
                    pc = segbase[2] + val;
                }
                ok = 1;
            }
            elif op == 207 {
                if op32 == 1 {
                    pop32;
                    x5 = val;
                    pop32;
                    x4 = val;
                    pop32;
                    x3 = val;
                    if pf == 0 {
                        if x4 % 4 > segs[2] % 4 {
                            pop32;
                            x2 = val;
                            pop32;
                            if pf == 0 {
                                loadseg 2, val;
                                regs[5] = x2;
                            }
                        }
                        loadseg 1, x4;
                        eflags = x3;
                        pc = segbase[2] + x5;
                    }
                }
                else {
                    pop16;
                    x5 = val;
                    pop16;
                    x4 = val;
                    pop16;
                    x3 = val;
                    if pf == 0 {
                        loadseg 1, x4;
                        eflags = eflags - eflags % 65536 + x3;
                        pc = segbase[2] + x5;
                    }
                }
                ok = 1;
            }
            elif op == 6 or (op == 14 or (op == 22 or op == 30)) {
                pushop segs[floor(op / 8) + 1];
                ok = 1;
            }
            elif op == 7 or (op == 23 or op == 31) {
                popop;
                if pf == 0 {
                    loadseg floor(op / 8), val;
                }
                ok = 1;
            }
            elif op == 140 or op == 142 {
                decodemodrm;
                if op == 142 {
                    if mod == 3 {
                        val = regs[rm + 1] % 65536;
                    }
                    else {
                        r16 addr;
                    }
                    if pf == 0 {
                        loadseg reg, val;
                    }
                }
                else {
                    x5 = segs[reg + 1];
                    if mod == 3 {
                        srop rm, x5;
                    }
                    else {
                        w16 addr, x5;
                    }
                }
                ok = 1;
            }
            elif op == 134 or op == 135 {
                decodemodrm;
                if op == 134 {
                    gr8 reg;
                    x5 = val;
                    if mod == 3 {
                        gr8 rm;
                        sr8 reg, val;
                        sr8 rm, x5;
                    }
                    else {
                        r8 addr;
                        if pf == 0 {
                            x4 = val;
                            w8 addr, x5;
                            if pf == 0 {
                                sr8 reg, x4;
                            }
                        }
                    }
                }
                else {
                    grop reg;
                    x5 = val;
                    if mod == 3 {
                        grop rm;
                        srop reg, val;
                        srop rm, x5;
                    }
                    else {
                        rop addr;
                        if pf == 0 {
                            x4 = val;
                            wop addr, x5;
                            if pf == 0 {
                                srop reg, x4;
                            }
                        }
                    }
                }
                ok = 1;
            }
            elif op > 144 and op < 152 {
                i = op - 144;
                grop 0;
                x5 = val;
                grop i;
                srop 0, val;
                srop i, x5;
                ok = 1;
            }
            elif op == 105 or op == 107 {
                decodemodrm;
                if mod == 3 {
                    grop rm;
                }
                else {
                    rop addr;
                }
                x5 = val;
                if op == 105 {
                    fetchimm;
                }
                else {
                    f8;
                    if val > 127 {
                        val += -256;
                    }
                }
                if pf == 0 {
                    x4 = val;
                    if op32 == 1 {
                        if not (x5 < 2147483648) {
                            x5 += -4294967296;
                        }
                        if not (x4 < 2147483648) {
                            x4 += -4294967296;
                        }
                        srop reg, x5 * x4 % 4294967296;
                    }
                    else {
                        if x5 > 32767 {
                            x5 += -65536;
                        }
                        if x4 > 32767 {
                            x4 += -65536;
                        }
                        srop reg, x5 * x4 % 65536;
                    }
                }
                ok = 1;
            }
            elif op == 152 {
                if op32 == 0 {
                    x1 = regs[1] % 256;
                    if x1 > 127 {
                        sr16 0, x1 + 65280;
                    }
                    else {
                        sr16 0, x1;
                    }
                }
                else {
                    x1 = regs[1] % 65536;
                    if x1 > 32767 {
                        regs[1] = x1 + 4294901760;
                    }
                    else {
                        regs[1] = x1;
                    }
                }
                ok = 1;
            }
            elif op == 153 {
                if op32 == 1 {
                    if not (regs[1] < 2147483648) {
                        regs[3] = 4294967295;
                    }
                    else {
                        regs[3] = 0;
                    }
                }
                elif regs[1] % 65536 > 32767 {
                    sr16 2, 65535;
                }
                else {
                    sr16 2, 0;
                }
                ok = 1;
            }
            elif op == 156 {
                pushop eflags;
                ok = 1;
            }
            elif op == 157 {
                popop;
                if pf == 0 {
                    if op32 == 1 {
                        eflags = val;
                    }
                    else {
                        eflags = eflags - eflags % 65536 + val;
                    }
                }
                ok = 1;
            }
            elif op == 96 {
                grop 4;
                x5 = val;
                k = 0;
                repeat 8 {
                    if pf == 0 {
                        if k == 4 {
                            pushop x5;
                        }
                        else {
                            grop k;
                            pushop val;
                        }
                    }
                    k += 1;
                }
                ok = 1;
            }
            elif op == 97 {
                k = 7;
                repeat 8 {
                    if pf == 0 {
                        popop;
                        if pf == 0 and not (k == 4) {
                            srop k, val;
                        }
                    }
                    k += -1;
                }
                ok = 1;
            }
            elif op == 234 or op == 154 {
                fetchimm;
                x5 = val;
                r16 pc;
                pc += 2;
                x4 = val;
                if op == 154 {
                    pushop segs[2];
                    pushop pc - segbase[2];
                }
                if pf == 0 {
                    loadseg 1, x4;
                    pc = segbase[2] + x5;
                }
                ok = 1;
            }
            elif op == 205 {
                f8;
                if pf == 0 {
                    eip = pc - segbase[2];
                    doint val, 0, 0;
                    pc = segbase[2] + eip;
                }
                ok = 1;
            }
            elif op == 196 or op == 197 {
                decodemodrm;
                rop addr;
                x5 = val;
                if op32 == 1 {
                    r16 addr + 4;
                }
                else {
                    r16 addr + 2;
                }
                if pf == 0 {
                    srop reg, x5;
                    if op == 196 {
                        loadseg 0, val;
                    }
                    else {
                        loadseg 3, val;
                    }
                }
                ok = 1;
            }
            elif op == 203 {
                popop;
                x5 = val;
                popop;
                if pf == 0 {
                    loadseg 1, val;
                    pc = segbase[2] + x5;
                }
                ok = 1;
            }
            elif op == 158 {
                eflags = eflags - eflags % 256 + floor(regs[1] / 256) % 256;
                ok = 1;
            }
            elif op == 159 {
                sr8 4, eflags % 256;
                ok = 1;
            }
            elif op > 215 and op < 224 {
                decodemodrm;
                if op == 223 and (mod == 3 and (reg == 4 and rm == 0)) {
                    sr16 0, 65535;
                }
                ok = 1;
            }
        }
        if pf == 1 {
            regs[1] = sv0;
            regs[2] = sv1;
            regs[3] = sv2;
            regs[4] = sv3;
            regs[5] = sv4;
            regs[6] = sv5;
            regs[7] = sv6;
            regs[8] = sv7;
            eflags = seflags;
            pf = 0;
            doint 14, 1, pferr;
        }
        else {
            x1 = pc - segbase[2];
            if def32 == 1 {
                eip = x1 % 4294967296;
            }
            else {
                eip = x1 % 65536;
            }
        }
    }
}
proc runbatch {
    repeat 500 {
        step32;
    }
    if ticks % 10000 == 0 {
        if picm_irr % 2 == 0 {
            picm_irr += 1;
        }
    }
    if length(kbdbuf) > 0 {
        if kbdstat % 2 == 0 {
            kbdstat += 1;
        }
        if floor(picm_irr / 2) % 2 == 0 {
            picm_irr += 2;
        }
    }
}
onflag {
    hide;
    erase_all;
    bootlinux;
    forever {
        repeat 20 {
            runbatch;
        }
        presentcells;
    }
}
onkey "a" {
    add 30 to kbdbuf;
    add 158 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "b" {
    add 48 to kbdbuf;
    add 176 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "c" {
    add 46 to kbdbuf;
    add 174 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "d" {
    add 32 to kbdbuf;
    add 160 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "e" {
    add 18 to kbdbuf;
    add 146 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "f" {
    add 33 to kbdbuf;
    add 161 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "g" {
    add 34 to kbdbuf;
    add 162 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "h" {
    add 35 to kbdbuf;
    add 163 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "i" {
    add 23 to kbdbuf;
    add 151 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "j" {
    add 36 to kbdbuf;
    add 164 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "k" {
    add 37 to kbdbuf;
    add 165 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "l" {
    add 38 to kbdbuf;
    add 166 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "m" {
    add 50 to kbdbuf;
    add 178 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "n" {
    add 49 to kbdbuf;
    add 177 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "o" {
    add 24 to kbdbuf;
    add 152 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "p" {
    add 25 to kbdbuf;
    add 153 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "q" {
    add 16 to kbdbuf;
    add 144 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "r" {
    add 19 to kbdbuf;
    add 147 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "s" {
    add 31 to kbdbuf;
    add 159 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "t" {
    add 20 to kbdbuf;
    add 148 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "u" {
    add 22 to kbdbuf;
    add 150 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "v" {
    add 47 to kbdbuf;
    add 175 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "w" {
    add 17 to kbdbuf;
    add 145 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "x" {
    add 45 to kbdbuf;
    add 173 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "y" {
    add 21 to kbdbuf;
    add 149 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "z" {
    add 44 to kbdbuf;
    add 172 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "0" {
    add 11 to kbdbuf;
    add 139 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "1" {
    add 2 to kbdbuf;
    add 130 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "2" {
    add 3 to kbdbuf;
    add 131 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "3" {
    add 4 to kbdbuf;
    add 132 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "4" {
    add 5 to kbdbuf;
    add 133 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "5" {
    add 6 to kbdbuf;
    add 134 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "6" {
    add 7 to kbdbuf;
    add 135 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "7" {
    add 8 to kbdbuf;
    add 136 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "8" {
    add 9 to kbdbuf;
    add 137 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "9" {
    add 10 to kbdbuf;
    add 138 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "space" {
    add 57 to kbdbuf;
    add 185 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "enter" {
    add 28 to kbdbuf;
    add 156 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "-" {
    add 12 to kbdbuf;
    add 140 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "." {
    add 52 to kbdbuf;
    add 180 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "/" {
    add 53 to kbdbuf;
    add 181 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "up arrow" {
    add 72 to kbdbuf;
    add 200 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "down arrow" {
    add 80 to kbdbuf;
    add 208 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "left arrow" {
    add 75 to kbdbuf;
    add 203 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
onkey "right arrow" {
    add 77 to kbdbuf;
    add 205 to kbdbuf;
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
