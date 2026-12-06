hide;
costumes "assets/data_0.png", "assets/data_1.png", "assets/data_2.png", "assets/data_3.png", "assets/data_4.png", "assets/data_5.png", "assets/data_6.png", "assets/data_7.png", "assets/data_8.png", "assets/data_9.png", "assets/data_10.png", "assets/data_11.png", "assets/data_12.png", "assets/data_13.png", "assets/data_14.png", "assets/data_15.png", "assets/data_16.png", "assets/data_17.png", "assets/data_18.png", "assets/data_19.png", "assets/data_20.png", "assets/data_21.png", "assets/data_22.png", "assets/data_23.png", "assets/data_24.png", "assets/data_25.png", "assets/data_26.png", "assets/data_27.png", "assets/data_28.png", "assets/data_29.png", "assets/data_30.png", "assets/data_31.png", "assets/data_32.png", "assets/data_33.png", "assets/data_34.png", "assets/data_35.png", "assets/data_36.png", "assets/data_37.png", "assets/data_38.png", "assets/data_39.png", "assets/data_40.png", "assets/data_41.png", "assets/data_42.png", "assets/data_43.png", "assets/data_44.png", "assets/data_45.png", "assets/data_46.png", "assets/data_47.png", "assets/data_48.png", "assets/data_49.png", "assets/data_50.png", "assets/data_51.png", "assets/data_52.png", "assets/data_53.png", "assets/data_54.png", "assets/data_55.png", "assets/data_56.png", "assets/data_57.png", "assets/data_58.png", "assets/data_59.png", "assets/data_60.png", "assets/data_61.png", "assets/data_62.png", "assets/data_63.png", "assets/data_64.png", "assets/data_65.png", "assets/data_66.png", "assets/data_67.png", "assets/data_68.png", "assets/data_69.png", "assets/data_70.png";
onflag {
    hide;
    goto 0, 0;
}
on "hd_show" {
    switch_costume imgc;
    goto_front;
    show;
}
on "hd_hide" {
    hide;
}
