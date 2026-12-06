set_y "-166";
costumes "assets/INPUT.svg", "assets/dot.svg" as "A", "assets/dot.svg" as "B", "assets/dot.svg" as "C", "assets/dot.svg" as "D", "assets/dot.svg" as "E", "assets/dot.svg" as "F", "assets/dot.svg" as "G", "assets/dot.svg" as "H", "assets/dot.svg" as "I", "assets/dot.svg" as "J", "assets/dot.svg" as "K", "assets/dot.svg" as "L", "assets/dot.svg" as "M", "assets/dot.svg" as "N", "assets/dot.svg" as "O", "assets/dot.svg" as "P", "assets/dot.svg" as "Q", "assets/dot.svg" as "R", "assets/dot.svg" as "S", "assets/dot.svg" as "T", "assets/dot.svg" as "U", "assets/dot.svg" as "V", "assets/dot.svg" as "W", "assets/dot.svg" as "X", "assets/dot.svg" as "Y", "assets/dot.svg" as "Z";
onflag {
    switch_costume "INPUT";
    goto 0, -166;
    goto_front;
    show;
}
onclick {
    ask "Linux \u30b3\u30de\u30f3\u30c9\u5165\u529b (\u7a7a\u6b04\u3067Enter / ^c \u3067Ctrl+C):";
    instr = answer();
    if instr == "^c" or instr == "^C" {
        add 29 to kbdbuf;
        add 46 to kbdbuf;
        add 174 to kbdbuf;
        add 157 to kbdbuf;
    }
    elif instr == "^d" or instr == "^D" {
        add 29 to kbdbuf;
        add 32 to kbdbuf;
        add 160 to kbdbuf;
        add 157 to kbdbuf;
    }
    else {
        inidx = 1;
        repeat length(instr) {
            inch = instr[inidx];
            inpos = inch in keychars;
            if inpos > 0 {
                insc = keyscans[inpos];
                insh = keyshift[inpos];
                switch_costume "INPUT";
                switch_costume inch;
                if costume_number() > 1 {
                    insh = 1;
                }
                switch_costume "INPUT";
                if insh == 1 {
                    add 42 to kbdbuf;
                }
                add insc to kbdbuf;
                add insc + 128 to kbdbuf;
                if insh == 1 {
                    add 170 to kbdbuf;
                }
            }
            inidx += 1;
        }
        add 28 to kbdbuf;
        add 156 to kbdbuf;
    }
    if kbdstat % 2 == 0 {
        kbdstat += 1;
    }
    if floor(picm_irr / 2) % 2 == 0 {
        picm_irr += 2;
    }
}
