'use strict';

/**
 * Yukiora Bot - Discord Application Emojileri Merkezi Modülü
 * Discord Developer Portal'dan yüklenen 1000 uygulama emojisini yönetir.
 */

class EmojiNesnesi {
    constructor(id, name, animated) {
        this.id = id;
        this.name = name;
        this.animated = Boolean(animated);
        this.tag = animated ? `<a:${name}:${id}>` : `<:${name}:${id}>`;
    }

    toString() {
        return this.tag;
    }
}

// 🎯 Developer Portal'dan senkronize edilen 1000 adet uygulama emojisi
const HAM_EMOJILER = [
    {
        "id": "1561682274515292180",
        "name": "role_manager",
        "animated": false
    },
    {
        "id": "1561682275714867310",
        "name": "roles",
        "animated": false
    },
    {
        "id": "1561682276855578725",
        "name": "rolepinkheart",
        "animated": true
    },
    {
        "id": "1561682278139170826",
        "name": "a_number_3",
        "animated": false
    },
    {
        "id": "1561682279397589102",
        "name": "a_number_2",
        "animated": false
    },
    {
        "id": "1561682281477701692",
        "name": "rolebutterflyblack",
        "animated": true
    },
    {
        "id": "1561682282878861413",
        "name": "a_number_6",
        "animated": false
    },
    {
        "id": "1561682284145287178",
        "name": "emote_number_5",
        "animated": false
    },
    {
        "id": "1561682286036910171",
        "name": "a_number_9",
        "animated": false
    },
    {
        "id": "1561682287639265361",
        "name": "w_number_8",
        "animated": false
    },
    {
        "id": "1561682289321189406",
        "name": "3770_this_animated_right",
        "animated": true
    },
    {
        "id": "1561682290881339392",
        "name": "2665_this_animated_left",
        "animated": true
    },
    {
        "id": "1561682292315783240",
        "name": "yes_yes",
        "animated": true
    },
    {
        "id": "1561682293678931988",
        "name": "animated_red_excl",
        "animated": true
    },
    {
        "id": "1561682294874316800",
        "name": "AnimatedBlueFire",
        "animated": true
    },
    {
        "id": "1561682296686379049",
        "name": "exclamation_animated",
        "animated": true
    },
    {
        "id": "1561682298481545246",
        "name": "animated_shout",
        "animated": true
    },
    {
        "id": "1561682300050346015",
        "name": "wave_animated",
        "animated": true
    },
    {
        "id": "1561682302390505572",
        "name": "Cross_Animated",
        "animated": true
    },
    {
        "id": "1561682303623893002",
        "name": "animated_announcements",
        "animated": true
    },
    {
        "id": "1561682305494417488",
        "name": "Animated_Loading_3",
        "animated": true
    },
    {
        "id": "1561682308656926771",
        "name": "a_number_10",
        "animated": false
    },
    {
        "id": "1561682310430982235",
        "name": "a_number_7",
        "animated": false
    },
    {
        "id": "1561682311701991424",
        "name": "a_number_4",
        "animated": false
    },
    {
        "id": "1561682313371328592",
        "name": "a_number_1",
        "animated": false
    },
    {
        "id": "1561682315237793813",
        "name": "rolesunflower",
        "animated": true
    },
    {
        "id": "1561682316856660049",
        "name": "end_role",
        "animated": true
    },
    {
        "id": "1561682319218188379",
        "name": "hemera_role",
        "animated": false
    },
    {
        "id": "1561682321038639104",
        "name": "rolebutterflyteal",
        "animated": true
    },
    {
        "id": "1561682322561048657",
        "name": "malerole",
        "animated": false
    },
    {
        "id": "1561682324331167764",
        "name": "siyahkalp1",
        "animated": true
    },
    {
        "id": "1561682325908099072",
        "name": "ates1",
        "animated": true
    },
    {
        "id": "1561682328298725429",
        "name": "beyaztac",
        "animated": true
    },
    {
        "id": "1561682329712463933",
        "name": "saritac",
        "animated": false
    },
    {
        "id": "1561682331360698409",
        "name": "pin",
        "animated": true
    },
    {
        "id": "1561682333743054879",
        "name": "Animated_boostroles",
        "animated": true
    },
    {
        "id": "1561682334988771430",
        "name": "role_server_booster",
        "animated": false
    },
    {
        "id": "1561682336477876284",
        "name": "role_mod",
        "animated": false
    },
    {
        "id": "1561682338402930738",
        "name": "rules",
        "animated": false
    },
    {
        "id": "1561684105744228372",
        "name": "348867glowingdotblack",
        "animated": false
    },
    {
        "id": "1561684106969088051",
        "name": "205667glowingdotwhite",
        "animated": false
    },
    {
        "id": "1561684108432646175",
        "name": "903705discorddev",
        "animated": false
    },
    {
        "id": "1561684109686865950",
        "name": "476098administrator",
        "animated": false
    },
    {
        "id": "1561703156856131654",
        "name": "verified_app_1",
        "animated": false
    },
    {
        "id": "1561703158718136360",
        "name": "verified_app_2",
        "animated": false
    },
    {
        "id": "1561703161016881223",
        "name": "verified_app_3",
        "animated": false
    },
    {
        "id": "1561703162560122892",
        "name": "verified_bot_1",
        "animated": false
    },
    {
        "id": "1561703164397359164",
        "name": "verified_bot_2",
        "animated": false
    },
    {
        "id": "1561703166083342367",
        "name": "verified_bot_3",
        "animated": false
    },
    {
        "id": "1561703168059117600",
        "name": "bot_1",
        "animated": false
    },
    {
        "id": "1561703170391154698",
        "name": "app_1",
        "animated": false
    },
    {
        "id": "1561703172073070602",
        "name": "app_2",
        "animated": false
    },
    {
        "id": "1561703173692071996",
        "name": "bot_2",
        "animated": false
    },
    {
        "id": "1561703299131121784",
        "name": "shield",
        "animated": false
    },
    {
        "id": "1561703300687073360",
        "name": "shield_1",
        "animated": false
    },
    {
        "id": "1561703302540820591",
        "name": "shield_2",
        "animated": false
    },
    {
        "id": "1561703304247902249",
        "name": "shield_3",
        "animated": false
    },
    {
        "id": "1561703305862971452",
        "name": "shield_4",
        "animated": false
    },
    {
        "id": "1561703307418796143",
        "name": "shield_5",
        "animated": false
    },
    {
        "id": "1561703309218160781",
        "name": "shield_6",
        "animated": false
    },
    {
        "id": "1561703310799667330",
        "name": "shield_7",
        "animated": false
    },
    {
        "id": "1561703312733110302",
        "name": "shield_8",
        "animated": false
    },
    {
        "id": "1561703314423422991",
        "name": "shield_9",
        "animated": false
    },
    {
        "id": "1561703316621099098",
        "name": "shield_10",
        "animated": false
    },
    {
        "id": "1561703317892112416",
        "name": "shield_11",
        "animated": false
    },
    {
        "id": "1561703320035528704",
        "name": "shield_12",
        "animated": false
    },
    {
        "id": "1561703363073019906",
        "name": "checkmark",
        "animated": false
    },
    {
        "id": "1561703364985622670",
        "name": "checkmark_1",
        "animated": false
    },
    {
        "id": "1561703366503956610",
        "name": "checkmark_2",
        "animated": false
    },
    {
        "id": "1561703368601378856",
        "name": "checkmark_3",
        "animated": false
    },
    {
        "id": "1561703370228764713",
        "name": "checkmark_4",
        "animated": false
    },
    {
        "id": "1561703371600044053",
        "name": "checkmark_5",
        "animated": false
    },
    {
        "id": "1561703373454049453",
        "name": "checkmark_6",
        "animated": false
    },
    {
        "id": "1561703375563923496",
        "name": "checkmark_7",
        "animated": false
    },
    {
        "id": "1561703377379786774",
        "name": "checkmark_8",
        "animated": false
    },
    {
        "id": "1561703379258843239",
        "name": "checkmark_9",
        "animated": false
    },
    {
        "id": "1561703380840353822",
        "name": "checkmark_10",
        "animated": false
    },
    {
        "id": "1561703382409027594",
        "name": "checkmark_11",
        "animated": false
    },
    {
        "id": "1561703383902060635",
        "name": "checkmark_12",
        "animated": false
    },
    {
        "id": "1561703385390911488",
        "name": "checkmark_13",
        "animated": false
    },
    {
        "id": "1561703387270094938",
        "name": "checkmark_14",
        "animated": false
    },
    {
        "id": "1561703388620525615",
        "name": "checkmark_15",
        "animated": false
    },
    {
        "id": "1561703390503895099",
        "name": "checkmark_16",
        "animated": false
    },
    {
        "id": "1561703392089477231",
        "name": "checkmark_17",
        "animated": false
    },
    {
        "id": "1561703393783975987",
        "name": "checkmark_18",
        "animated": false
    },
    {
        "id": "1561703395784523786",
        "name": "checkmark_19",
        "animated": false
    },
    {
        "id": "1561703397491736637",
        "name": "checkmark_20",
        "animated": false
    },
    {
        "id": "1561703399265796106",
        "name": "checkmark_21",
        "animated": false
    },
    {
        "id": "1561703400851247150",
        "name": "checkmark_22",
        "animated": false
    },
    {
        "id": "1561703402575237123",
        "name": "checkmark_23",
        "animated": false
    },
    {
        "id": "1561703404793757809",
        "name": "checkmark_24",
        "animated": false
    },
    {
        "id": "1561703406354300939",
        "name": "checkmark_25",
        "animated": false
    },
    {
        "id": "1561703408061390911",
        "name": "checkmark_26",
        "animated": false
    },
    {
        "id": "1561703410116460564",
        "name": "checkmark_27",
        "animated": false
    },
    {
        "id": "1561703411651579999",
        "name": "checkmark_28",
        "animated": false
    },
    {
        "id": "1561703413480423444",
        "name": "checkmark_29",
        "animated": false
    },
    {
        "id": "1561703415749287976",
        "name": "checkmark_30",
        "animated": false
    },
    {
        "id": "1561703419193069599",
        "name": "checkmark_31",
        "animated": false
    },
    {
        "id": "1561703538399125524",
        "name": "animated_arrow_green",
        "animated": true
    },
    {
        "id": "1561703540546609192",
        "name": "animated_arrow_bluelite",
        "animated": true
    },
    {
        "id": "1561703543097004102",
        "name": "animated_arrow_orange",
        "animated": true
    },
    {
        "id": "1561703546276155482",
        "name": "animated_arrow_purple",
        "animated": true
    },
    {
        "id": "1561703548817768448",
        "name": "animated_arrow_red",
        "animated": true
    },
    {
        "id": "1561703551007326218",
        "name": "animated_arrow_yellow",
        "animated": true
    },
    {
        "id": "1561703553200820275",
        "name": "animated_arrow_pink2",
        "animated": true
    },
    {
        "id": "1561703555071606885",
        "name": "animated_arrow_pink",
        "animated": true
    },
    {
        "id": "1561703556967301130",
        "name": "animated_arrow_white",
        "animated": true
    },
    {
        "id": "1561703559026974790",
        "name": "animated_arrow_blue",
        "animated": true
    },
    {
        "id": "1561703716514570293",
        "name": "orangerubycrownheart",
        "animated": false
    },
    {
        "id": "1561703719001657466",
        "name": "greenrubycrownheart",
        "animated": false
    },
    {
        "id": "1561703721296068679",
        "name": "purplerubycrownheart",
        "animated": false
    },
    {
        "id": "1561703723397550120",
        "name": "whiterubycrownheart",
        "animated": false
    },
    {
        "id": "1561703725683445810",
        "name": "pinkrubycrownheart",
        "animated": false
    },
    {
        "id": "1561703727541264426",
        "name": "redrubycrownheart",
        "animated": false
    },
    {
        "id": "1561703729982603334",
        "name": "yellowrubycrownheart",
        "animated": false
    },
    {
        "id": "1561703731815256154",
        "name": "pinkgirlyflower",
        "animated": true
    },
    {
        "id": "1561703734809993306",
        "name": "rainbowflashingflower",
        "animated": true
    },
    {
        "id": "1561703737033101423",
        "name": "embroiderflower",
        "animated": false
    },
    {
        "id": "1561703739469996052",
        "name": "fallingflowers",
        "animated": false
    },
    {
        "id": "1561703741206306826",
        "name": "blackheartwaxseal",
        "animated": false
    },
    {
        "id": "1561703742678503424",
        "name": "pinkheartflash",
        "animated": true
    },
    {
        "id": "1561703744230522954",
        "name": "heartpotion",
        "animated": true
    },
    {
        "id": "1561703746788921434",
        "name": "hexbc827e",
        "animated": false
    },
    {
        "id": "1561703749427265656",
        "name": "pearly",
        "animated": false
    },
    {
        "id": "1561703751381942292",
        "name": "scribbleheart",
        "animated": true
    },
    {
        "id": "1561703752833175702",
        "name": "polkadotbutterfly",
        "animated": true
    },
    {
        "id": "1561703754368028712",
        "name": "safetypinheart",
        "animated": true
    },
    {
        "id": "1561703755706007555",
        "name": "pinkmusicplayer",
        "animated": true
    },
    {
        "id": "1561703757635387442",
        "name": "blinkingpixelheart",
        "animated": true
    },
    {
        "id": "1561703759229231194",
        "name": "pinksparklebutterfly",
        "animated": true
    },
    {
        "id": "1561703760923856946",
        "name": "heartribbon",
        "animated": true
    },
    {
        "id": "1561703762865688637",
        "name": "pinkheartbounce",
        "animated": true
    },
    {
        "id": "1561703764765708388",
        "name": "bluerubycrownheart",
        "animated": false
    },
    {
        "id": "1561703766737031228",
        "name": "blackrubycrownheart",
        "animated": false
    },
    {
        "id": "1561703768679125084",
        "name": "lightbluerubycrownheart",
        "animated": false
    },
    {
        "id": "1561703770608508970",
        "name": "pinkheartcrown",
        "animated": true
    },
    {
        "id": "1561704102642196591",
        "name": "music_dog",
        "animated": true
    },
    {
        "id": "1561704105020231780",
        "name": "walterjam",
        "animated": true
    },
    {
        "id": "1561704106677116928",
        "name": "music",
        "animated": true
    },
    {
        "id": "1561704108967338064",
        "name": "koukou",
        "animated": true
    },
    {
        "id": "1561704110938656779",
        "name": "banger_mario",
        "animated": true
    },
    {
        "id": "1561704113383809190",
        "name": "lilbturnup",
        "animated": true
    },
    {
        "id": "1561704115623567470",
        "name": "pepebanger",
        "animated": true
    },
    {
        "id": "1561704117305344082",
        "name": "jellyfishjam2",
        "animated": true
    },
    {
        "id": "1561704119427793016",
        "name": "dance",
        "animated": true
    },
    {
        "id": "1561704121189531718",
        "name": "barbierock",
        "animated": true
    },
    {
        "id": "1561704124268027955",
        "name": "danceararagi",
        "animated": true
    },
    {
        "id": "1561704127032066139",
        "name": "kfc_dance",
        "animated": true
    },
    {
        "id": "1561704257089048617",
        "name": "orangeneoncrown",
        "animated": false
    },
    {
        "id": "1561704259093925968",
        "name": "whitedrippingneonglowingcrown",
        "animated": false
    },
    {
        "id": "1561704262000447511",
        "name": "orangecreamdrippingglowingcrown",
        "animated": false
    },
    {
        "id": "1561704263871111178",
        "name": "bluedrippingglowingcrown",
        "animated": false
    },
    {
        "id": "1561704265863536680",
        "name": "limegreendrippingglowingcrown",
        "animated": false
    },
    {
        "id": "1561704267876798577",
        "name": "lightbluedrippingglowingcrown",
        "animated": false
    },
    {
        "id": "1561704270342922301",
        "name": "cyandrippingglowingcrown",
        "animated": false
    },
    {
        "id": "1561704272213581916",
        "name": "reddrippingglowingcrown",
        "animated": false
    },
    {
        "id": "1561704273719599174",
        "name": "tealdrippingglowingcrown",
        "animated": false
    },
    {
        "id": "1561704275254579251",
        "name": "purpledrippingglowingcrown",
        "animated": false
    },
    {
        "id": "1561704277372698654",
        "name": "pinkdrippingglowingcrown",
        "animated": false
    },
    {
        "id": "1561704278761021492",
        "name": "lilacdrippingglowingcrown",
        "animated": false
    },
    {
        "id": "1561704280904302652",
        "name": "developer_blue_shiny",
        "animated": false
    },
    {
        "id": "1561704282275840184",
        "name": "developer_mint_shiny",
        "animated": false
    },
    {
        "id": "1561704284368805959",
        "name": "developer_ruby_shiny",
        "animated": false
    },
    {
        "id": "1561704286101049414",
        "name": "holographicownerroleicon",
        "animated": false
    },
    {
        "id": "1561704288437407916",
        "name": "holographicroleicon",
        "animated": false
    },
    {
        "id": "1561709008438427648",
        "name": "31890_slotsitem1",
        "animated": false
    },
    {
        "id": "1561709010657345676",
        "name": "755872_slotsitem2",
        "animated": false
    },
    {
        "id": "1561709012871815268",
        "name": "835738_slotsitem3",
        "animated": false
    },
    {
        "id": "1561709014646268025",
        "name": "466211_slotsitem4",
        "animated": false
    },
    {
        "id": "1561709016525180938",
        "name": "797871_slotsitem5",
        "animated": false
    },
    {
        "id": "1561710115663388722",
        "name": "56201_pixelsz",
        "animated": false
    },
    {
        "id": "1561710118826016791",
        "name": "19727_pi_coin",
        "animated": false
    },
    {
        "id": "1561710120910463086",
        "name": "11382_vbucks",
        "animated": false
    },
    {
        "id": "1561710122785312779",
        "name": "65771_solana",
        "animated": false
    },
    {
        "id": "1561710124756639745",
        "name": "77959_msp_starcoin",
        "animated": false
    },
    {
        "id": "1561710126455586930",
        "name": "96597_msp_diamond",
        "animated": false
    },
    {
        "id": "1561710127915208807",
        "name": "89310_minecoins",
        "animated": false
    },
    {
        "id": "1561710129307582605",
        "name": "32558_lucent",
        "animated": false
    },
    {
        "id": "1561710131417456700",
        "name": "9660_xrp",
        "animated": false
    },
    {
        "id": "1561710133195579454",
        "name": "6765_wallet",
        "animated": false
    },
    {
        "id": "1561710134755852428",
        "name": "3180_stripe",
        "animated": false
    },
    {
        "id": "1561710136308011010",
        "name": "7868_usdt",
        "animated": false
    },
    {
        "id": "1561710138258235483",
        "name": "5455_litecoin",
        "animated": false
    },
    {
        "id": "1561710140133220382",
        "name": "7187_solana",
        "animated": false
    },
    {
        "id": "1561710141743824958",
        "name": "9643_xrp",
        "animated": false
    },
    {
        "id": "1561710144067469312",
        "name": "7744_polkadot",
        "animated": false
    },
    {
        "id": "1561773381416648815",
        "name": "ticket_create",
        "animated": true
    },
    {
        "id": "1561773389859790920",
        "name": "ticket_support",
        "animated": false
    },
    {
        "id": "1561773398021906452",
        "name": "ticket_archive",
        "animated": false
    },
    {
        "id": "1561773405861187604",
        "name": "ticket_card",
        "animated": false
    },
    {
        "id": "1561773413729566770",
        "name": "ticket_close",
        "animated": false
    },
    {
        "id": "1561773421493227540",
        "name": "ticket_vip",
        "animated": false
    },
    {
        "id": "1561773430213185589",
        "name": "roulette_wheel",
        "animated": false
    },
    {
        "id": "1561773438807445615",
        "name": "blackjack_cards",
        "animated": false
    },
    {
        "id": "1561773447703437396",
        "name": "dice_animated",
        "animated": true
    },
    {
        "id": "1561773456125591677",
        "name": "dice_3d",
        "animated": false
    },
    {
        "id": "1561773464464138402",
        "name": "slot_jackpot",
        "animated": false
    },
    {
        "id": "1561773472546295950",
        "name": "joker_wild",
        "animated": false
    },
    {
        "id": "1561773480108892251",
        "name": "chip_kirmizi",
        "animated": false
    },
    {
        "id": "1561773487998242918",
        "name": "chip_siyah",
        "animated": false
    },
    {
        "id": "1561773495761768498",
        "name": "chip_yesil",
        "animated": false
    },
    {
        "id": "1561773503642865714",
        "name": "chip_mavi",
        "animated": false
    },
    {
        "id": "1561773512442642630",
        "name": "chip_altin",
        "animated": false
    },
    {
        "id": "1561773521284112435",
        "name": "gavel_ban",
        "animated": false
    },
    {
        "id": "1561773529412804658",
        "name": "gavel_3d",
        "animated": false
    },
    {
        "id": "1561773537595887616",
        "name": "channel_lock",
        "animated": false
    },
    {
        "id": "1561773545598488689",
        "name": "channel_unlock",
        "animated": false
    },
    {
        "id": "1561773553261486223",
        "name": "shield_secure",
        "animated": false
    },
    {
        "id": "1561773562522501190",
        "name": "siren_alarm",
        "animated": true
    },
    {
        "id": "1561773569980235868",
        "name": "siren_3d",
        "animated": false
    },
    {
        "id": "1561773578192420984",
        "name": "maden_kazma",
        "animated": false
    },
    {
        "id": "1561773586807529502",
        "name": "maden_yakut",
        "animated": false
    },
    {
        "id": "1561773594856652862",
        "name": "balik_olta",
        "animated": false
    },
    {
        "id": "1561773604499230741",
        "name": "balik_av",
        "animated": false
    },
    {
        "id": "1561773612514410567",
        "name": "ekonomi_para_torbasi",
        "animated": false
    },
    {
        "id": "1561773620957806786",
        "name": "ekonomi_altin_para",
        "animated": false
    },
    {
        "id": "1561773629950136491",
        "name": "duello_kilic",
        "animated": false
    },
    {
        "id": "1561773637470658693",
        "name": "sosyal_yuzuk",
        "animated": false
    },
    {
        "id": "1561773645678776510",
        "name": "sosyal_pasta",
        "animated": false
    },
    {
        "id": "1561773653048172706",
        "name": "ses_kulaklik",
        "animated": false
    },
    {
        "id": "1561776148550127789",
        "name": "ayar_cark",
        "animated": false
    },
    {
        "id": "1561776156833878068",
        "name": "paket_kutu",
        "animated": false
    },
    {
        "id": "1561776165041995886",
        "name": "arama_buyutec",
        "animated": false
    },
    {
        "id": "1561776175012118659",
        "name": "kupa_altin",
        "animated": false
    },
    {
        "id": "1561776187200512101",
        "name": "hediye_kutu",
        "animated": false
    },
    {
        "id": "1561776195727786104",
        "name": "bomba_patlama",
        "animated": false
    },
    {
        "id": "1561776204124520498",
        "name": "banka_kasa",
        "animated": false
    },
    {
        "id": "1561776212765048915",
        "name": "grafik_artis",
        "animated": false
    },
    {
        "id": "1561776221035958393",
        "name": "grafik_dusus",
        "animated": false
    },
    {
        "id": "1561776228443103333",
        "name": "parilti_yildiz",
        "animated": false
    },
    {
        "id": "1561776236391567492",
        "name": "kalp_kirik_3d",
        "animated": false
    },
    {
        "id": "1561776244880572427",
        "name": "kullanici_profil_3d",
        "animated": false
    },
    {
        "id": "1561776253546008697",
        "name": "market_sepeti",
        "animated": false
    },
    {
        "id": "1561824489937965118",
        "name": "kurulum_sihirbaz",
        "animated": false
    },
    {
        "id": "1561824496455782515",
        "name": "kurulum_ayar",
        "animated": false
    },
    {
        "id": "1561824504324558928",
        "name": "log_mod",
        "animated": false
    },
    {
        "id": "1561824511190503504",
        "name": "log_mesaj",
        "animated": false
    },
    {
        "id": "1561824517788143686",
        "name": "log_ses",
        "animated": false
    },
    {
        "id": "1561824525648400555",
        "name": "log_giris",
        "animated": false
    },
    {
        "id": "1561824532891828395",
        "name": "log_guvenlik",
        "animated": false
    },
    {
        "id": "1561824539934203950",
        "name": "log_ekonomi",
        "animated": false
    },
    {
        "id": "1561824546938687528",
        "name": "log_partner",
        "animated": false
    },
    {
        "id": "1561824553678672093",
        "name": "rank_yildiz",
        "animated": false
    },
    {
        "id": "1561824561295790191",
        "name": "rank_kupa",
        "animated": false
    },
    {
        "id": "1561824567947956284",
        "name": "rank_madalya",
        "animated": false
    },
    {
        "id": "1562191053245906995",
        "name": "kalp_heartautumnleaf",
        "animated": true
    },
    {
        "id": "1562191059285450784",
        "name": "kalp_fallleafheart",
        "animated": true
    },
    {
        "id": "1562191065899991161",
        "name": "kalp_wink_love",
        "animated": false
    },
    {
        "id": "1562191072384389231",
        "name": "kalp_heartnormal",
        "animated": false
    },
    {
        "id": "1562191079015583764",
        "name": "kalp_hellotexttelevision",
        "animated": true
    },
    {
        "id": "1562191085525139456",
        "name": "kalp_pinksummersunnies",
        "animated": true
    },
    {
        "id": "1562191093150392390",
        "name": "kalp_cutepinkbunnygirl",
        "animated": true
    },
    {
        "id": "1562191099806748722",
        "name": "kalp_hearts",
        "animated": false
    },
    {
        "id": "1562191106039357441",
        "name": "kalp_blackhearts",
        "animated": false
    },
    {
        "id": "1562191112326615080",
        "name": "kalp_blackheart",
        "animated": false
    },
    {
        "id": "1562191118077136998",
        "name": "kalp_fishlove",
        "animated": false
    },
    {
        "id": "1562191124674650273",
        "name": "kalp_blueheart",
        "animated": false
    },
    {
        "id": "1562191130521501707",
        "name": "kalp_orangeheart",
        "animated": false
    },
    {
        "id": "1562191136880066684",
        "name": "kalp_orangehearts",
        "animated": false
    },
    {
        "id": "1562191143809056768",
        "name": "kalp_purpleheart",
        "animated": false
    },
    {
        "id": "1562191150238933072",
        "name": "kalp_yellowhearts",
        "animated": false
    },
    {
        "id": "1562191156551614586",
        "name": "kalp_whiteheart",
        "animated": false
    },
    {
        "id": "1562191162867982338",
        "name": "kalp_whitehearts",
        "animated": false
    },
    {
        "id": "1562191169440710658",
        "name": "kalp_love",
        "animated": false
    },
    {
        "id": "1562191175933497465",
        "name": "kalp_purplehearts",
        "animated": false
    },
    {
        "id": "1562191182228881448",
        "name": "kalp_bluehearts",
        "animated": false
    },
    {
        "id": "1562191188738703563",
        "name": "kalp_blackheart_21",
        "animated": true
    },
    {
        "id": "1562191195369897985",
        "name": "kalp_blueheart_22",
        "animated": true
    },
    {
        "id": "1562191201728208916",
        "name": "kalp_orangeheart_23",
        "animated": true
    },
    {
        "id": "1562191208850264186",
        "name": "kalp_purpleheart_24",
        "animated": true
    },
    {
        "id": "1562191217897508915",
        "name": "kalp_whiteheart_25",
        "animated": true
    },
    {
        "id": "1562191224864243772",
        "name": "kalp_heart",
        "animated": false
    },
    {
        "id": "1562191231977652234",
        "name": "kalp_gothicblackheart",
        "animated": false
    },
    {
        "id": "1562191238881485002",
        "name": "kalp_gothicredheart",
        "animated": false
    },
    {
        "id": "1562191245693026456",
        "name": "kalp_gothicheartring",
        "animated": false
    },
    {
        "id": "1562191252500381718",
        "name": "kalp_gothchoker",
        "animated": false
    },
    {
        "id": "1562191259362263192",
        "name": "kalp_blackheart_31",
        "animated": false
    },
    {
        "id": "1562191266555494551",
        "name": "kalp_blueheart_32",
        "animated": false
    },
    {
        "id": "1562191273031508045",
        "name": "kalp_greenheart",
        "animated": false
    },
    {
        "id": "1562191279486406697",
        "name": "kalp_redheart",
        "animated": false
    },
    {
        "id": "1562191286427983872",
        "name": "kalp_whiteheart_35",
        "animated": false
    },
    {
        "id": "1562191292983939193",
        "name": "kalp_purpleheart_36",
        "animated": false
    },
    {
        "id": "1562191299904536697",
        "name": "kalp_red_heart",
        "animated": false
    },
    {
        "id": "1562191307408023612",
        "name": "kalp_yellow_heart",
        "animated": false
    },
    {
        "id": "1562191314752381028",
        "name": "kalp_orange_heart",
        "animated": false
    },
    {
        "id": "1562191321567858848",
        "name": "kalp_green_heart",
        "animated": false
    },
    {
        "id": "1562191328610230302",
        "name": "kalp_cyan_heart",
        "animated": false
    },
    {
        "id": "1562191335404867676",
        "name": "kalp_lime_heart",
        "animated": false
    },
    {
        "id": "1562191342547894312",
        "name": "kalp_teal_heart",
        "animated": false
    },
    {
        "id": "1562191349497991330",
        "name": "kalp_purple_heart",
        "animated": false
    },
    {
        "id": "1562191356506411028",
        "name": "kalp_blue_heart",
        "animated": false
    },
    {
        "id": "1562191364249100289",
        "name": "kalp_violent_heart",
        "animated": false
    },
    {
        "id": "1562191371606032527",
        "name": "kalp_navy_heart",
        "animated": false
    },
    {
        "id": "1562191379084484741",
        "name": "kalp_pink_heart",
        "animated": false
    },
    {
        "id": "1562191386596606096",
        "name": "kalp_pinkpandahearts",
        "animated": true
    },
    {
        "id": "1562191395249324043",
        "name": "kalp_booklove",
        "animated": true
    },
    {
        "id": "1562191401498714152",
        "name": "kalp_nodlovecat",
        "animated": true
    },
    {
        "id": "1562191407911936004",
        "name": "kalp_catpawwave",
        "animated": true
    },
    {
        "id": "1562191415897886771",
        "name": "kalp_ttklovebutterfly",
        "animated": false
    },
    {
        "id": "1562191423158227025",
        "name": "kalp_divasparkleheels",
        "animated": true
    },
    {
        "id": "1562191429617455154",
        "name": "kalp_joyfulholidaypresents",
        "animated": true
    },
    {
        "id": "1562191436722470942",
        "name": "kalp_rainbowraininghearts",
        "animated": true
    },
    {
        "id": "1562191444616151081",
        "name": "kalp_blueballoonteddybear",
        "animated": true
    },
    {
        "id": "1562191450676920421",
        "name": "kalp_poohandtiggerhearts",
        "animated": true
    },
    {
        "id": "1562191457509441676",
        "name": "kalp_skelanimalicon",
        "animated": true
    },
    {
        "id": "1562191463755030589",
        "name": "kelebek_magicalbutterfly",
        "animated": true
    },
    {
        "id": "1562191470457397350",
        "name": "kelebek_pinksparklebutterfly",
        "animated": true
    },
    {
        "id": "1562191476899717130",
        "name": "kelebek_goldenheartbutterfly",
        "animated": true
    },
    {
        "id": "1562191483304673290",
        "name": "kelebek_flowersandbutterflies",
        "animated": true
    },
    {
        "id": "1562191489209995326",
        "name": "kelebek_pinksparklebutterfly_4",
        "animated": true
    },
    {
        "id": "1562191497577766984",
        "name": "kelebek_cyansparklybutterfly",
        "animated": true
    },
    {
        "id": "1562191505760854056",
        "name": "kelebek_darkbluesparklybutterfly",
        "animated": true
    },
    {
        "id": "1562191513268785162",
        "name": "kelebek_darkpurplesparklybutterf",
        "animated": true
    },
    {
        "id": "1562191520092659843",
        "name": "kelebek_bluesparklybutterfly",
        "animated": true
    },
    {
        "id": "1562191527512637632",
        "name": "kelebek_sparklyredbutterfly",
        "animated": true
    },
    {
        "id": "1562191534873509929",
        "name": "kelebek_sparklyyellowbutterfly",
        "animated": true
    },
    {
        "id": "1562191542465208410",
        "name": "kelebek_limegreensparklybutterfl",
        "animated": true
    },
    {
        "id": "1562191550107361310",
        "name": "kelebek_orangesparklybutterfly",
        "animated": true
    },
    {
        "id": "1562191557149593600",
        "name": "kelebek_mutedredsparklybutterfly",
        "animated": true
    },
    {
        "id": "1562191564770377768",
        "name": "kelebek_mintsparklybutterfly",
        "animated": true
    },
    {
        "id": "1562191573234614294",
        "name": "kelebek_hotpinksparklybutterfly",
        "animated": true
    },
    {
        "id": "1562191580629041243",
        "name": "kelebek_greensparklybutterfly",
        "animated": true
    },
    {
        "id": "1562191587621212271",
        "name": "kelebek_pixelpinkbutterfly",
        "animated": false
    },
    {
        "id": "1562191594608918588",
        "name": "kelebek_hellokittybutterfly",
        "animated": false
    },
    {
        "id": "1562191601537650789",
        "name": "kelebek_pinkbutterfly",
        "animated": false
    },
    {
        "id": "1562191608496001147",
        "name": "kelebek_nature",
        "animated": true
    },
    {
        "id": "1562191615320137791",
        "name": "kelebek_ceramicbutterfly",
        "animated": false
    },
    {
        "id": "1562191623235051582",
        "name": "kelebek_simplebutterfly",
        "animated": false
    },
    {
        "id": "1562191630100987956",
        "name": "kelebek_galaxybutterfly",
        "animated": false
    },
    {
        "id": "1562191636597837845",
        "name": "kelebek_flower_butterfly",
        "animated": true
    },
    {
        "id": "1562191643443077221",
        "name": "kelebek_butterflies",
        "animated": true
    },
    {
        "id": "1562191650996879454",
        "name": "kelebek_gothicbutterfly",
        "animated": true
    },
    {
        "id": "1562191658018275330",
        "name": "kelebek_insomniabutterfly",
        "animated": true
    },
    {
        "id": "1562191664116793446",
        "name": "kelebek_butterfly",
        "animated": false
    },
    {
        "id": "1562191671154970634",
        "name": "kelebek_butterfly_29",
        "animated": false
    },
    {
        "id": "1562191677572128864",
        "name": "kelebek_maplestoryflutterbuzz",
        "animated": true
    },
    {
        "id": "1562191685029601455",
        "name": "kelebek_bluebutterfly",
        "animated": true
    },
    {
        "id": "1562191691715313814",
        "name": "kelebek_butterfly3",
        "animated": true
    },
    {
        "id": "1562191698342314024",
        "name": "kelebek_butterfly_33",
        "animated": true
    },
    {
        "id": "1562191705447600158",
        "name": "kelebek_orangeunicorn",
        "animated": false
    },
    {
        "id": "1562191713798332446",
        "name": "kelebek_crystalbutterfly",
        "animated": false
    },
    {
        "id": "1562191721008472224",
        "name": "kelebek_blackglitterbutterfly",
        "animated": false
    },
    {
        "id": "1562191728243515473",
        "name": "kelebek_sparkly_blue_butterfly",
        "animated": false
    },
    {
        "id": "1562191734857932920",
        "name": "kelebek_hellobutterflytext",
        "animated": false
    },
    {
        "id": "1562191741275086928",
        "name": "kelebek_butterfly_39",
        "animated": true
    },
    {
        "id": "1562191749382676591",
        "name": "kelebek_butterflycat",
        "animated": false
    },
    {
        "id": "1562191755913469952",
        "name": "kelebek_butterflydog",
        "animated": false
    },
    {
        "id": "1562191762657644714",
        "name": "kelebek_fly",
        "animated": false
    },
    {
        "id": "1562191768819212490",
        "name": "kelebek_pinkbutterfly_43",
        "animated": false
    },
    {
        "id": "1562191775341482034",
        "name": "kelebek_whitebutterfly",
        "animated": false
    },
    {
        "id": "1562191781813288971",
        "name": "kelebek_nikkibutterfly",
        "animated": false
    },
    {
        "id": "1562191788444221590",
        "name": "kelebek_nikkinature",
        "animated": false
    },
    {
        "id": "1562191794878419004",
        "name": "kelebek_butterfly_47",
        "animated": false
    },
    {
        "id": "1562191801295700030",
        "name": "kelebek_butterfly_48",
        "animated": false
    },
    {
        "id": "1562191807792545913",
        "name": "kelebek_butterfly_49",
        "animated": false
    },
    {
        "id": "1562191815082377297",
        "name": "kelebek_belgiumbutterfly",
        "animated": false
    },
    {
        "id": "1562191822376271953",
        "name": "kelebek_gag_butterfly",
        "animated": false
    },
    {
        "id": "1562191830160773271",
        "name": "kelebek_butterfly_52",
        "animated": false
    },
    {
        "id": "1562191838566289498",
        "name": "kelebek_bo7butterfly",
        "animated": false
    },
    {
        "id": "1562191845906190396",
        "name": "kelebek_butterflyheart",
        "animated": false
    },
    {
        "id": "1562191852197646337",
        "name": "kelebek_orange_butterfly",
        "animated": false
    },
    {
        "id": "1562191859017719859",
        "name": "kelebek_purple_butterfly",
        "animated": false
    },
    {
        "id": "1562191865866883143",
        "name": "kelebek_black_butterfly",
        "animated": false
    },
    {
        "id": "1562191872502407249",
        "name": "kelebek_green_butterfly",
        "animated": false
    },
    {
        "id": "1562191879137927168",
        "name": "kelebek_blue_butterfly",
        "animated": false
    },
    {
        "id": "1562191885487841311",
        "name": "dans_sparklystarflowerdance",
        "animated": true
    },
    {
        "id": "1562191892152586433",
        "name": "dans_heartdinodance",
        "animated": true
    },
    {
        "id": "1562191898821795850",
        "name": "dans_dancingrainbowdiva",
        "animated": true
    },
    {
        "id": "1562191905679343706",
        "name": "dans_tetodance",
        "animated": true
    },
    {
        "id": "1562191913992331354",
        "name": "dans_spongebob_dance",
        "animated": true
    },
    {
        "id": "1562191922565488681",
        "name": "dans_jellyfishjam",
        "animated": true
    },
    {
        "id": "1562191929830154272",
        "name": "dans_jellyfishjam2",
        "animated": true
    },
    {
        "id": "1562191936725450907",
        "name": "dans_spongebob",
        "animated": true
    },
    {
        "id": "1562191944082399345",
        "name": "dans_chibi",
        "animated": true
    },
    {
        "id": "1562191950650671215",
        "name": "dans_pumpkindance",
        "animated": true
    },
    {
        "id": "1562191957487255593",
        "name": "dans_pumpkindance_10",
        "animated": true
    },
    {
        "id": "1562191964886143006",
        "name": "dans_pumpkindance_11",
        "animated": true
    },
    {
        "id": "1562191971458486313",
        "name": "dans_gojobum",
        "animated": true
    },
    {
        "id": "1562191979255701626",
        "name": "dans_robocodance",
        "animated": true
    },
    {
        "id": "1562191987132596226",
        "name": "dans_kitty_dance",
        "animated": true
    },
    {
        "id": "1562191994300670072",
        "name": "dans_kitty_wiggle",
        "animated": true
    },
    {
        "id": "1562192002618097795",
        "name": "dans_alarm_dancing_cat",
        "animated": true
    },
    {
        "id": "1562192009144442940",
        "name": "dans_damdam",
        "animated": true
    },
    {
        "id": "1562192016803102750",
        "name": "dans_catsdancing",
        "animated": true
    },
    {
        "id": "1562192032334876802",
        "name": "dans_dancing",
        "animated": false
    },
    {
        "id": "1562192039049826356",
        "name": "dans_catgangnamstyle",
        "animated": false
    },
    {
        "id": "1562192046364561610",
        "name": "dans_agahappy",
        "animated": true
    },
    {
        "id": "1562192052509479024",
        "name": "dans_luigi_dance",
        "animated": false
    },
    {
        "id": "1562192059736133684",
        "name": "dans_peachgomamusic",
        "animated": true
    },
    {
        "id": "1562192066316865557",
        "name": "dans_peachexcited",
        "animated": true
    },
    {
        "id": "1562192073183076415",
        "name": "dans_peachgomalovedance",
        "animated": true
    },
    {
        "id": "1562192080829161503",
        "name": "dans_peachgomaholdhands",
        "animated": true
    },
    {
        "id": "1562192087611613407",
        "name": "dans_peachrainbow",
        "animated": true
    },
    {
        "id": "1562192094834196480",
        "name": "dans_peachspin",
        "animated": true
    },
    {
        "id": "1562192101666594879",
        "name": "dans_princeofegypt",
        "animated": true
    },
    {
        "id": "1562192110302535851",
        "name": "dans_peachsparkle",
        "animated": true
    },
    {
        "id": "1562192117558939758",
        "name": "dans_peachpink",
        "animated": true
    },
    {
        "id": "1562192124022366280",
        "name": "dans_peachdance",
        "animated": true
    },
    {
        "id": "1562192130305294416",
        "name": "dans_gomadance",
        "animated": true
    },
    {
        "id": "1562192137280557087",
        "name": "dans_gomadance_34",
        "animated": true
    },
    {
        "id": "1562192145870487653",
        "name": "dans_peachgomadance",
        "animated": true
    },
    {
        "id": "1562192153692610661",
        "name": "dans_gomaspinspeach",
        "animated": true
    },
    {
        "id": "1562192160378593361",
        "name": "dans_peachexcited_37",
        "animated": true
    },
    {
        "id": "1562192167634600127",
        "name": "dans_peachdance_38",
        "animated": true
    },
    {
        "id": "1562192174328709220",
        "name": "dans_giraffe",
        "animated": true
    },
    {
        "id": "1562192180813238392",
        "name": "dans_trolldance",
        "animated": true
    },
    {
        "id": "1562192188002279465",
        "name": "dans_dance",
        "animated": true
    },
    {
        "id": "1562192194197004399",
        "name": "dans_hellokittyshakinghead",
        "animated": true
    },
    {
        "id": "1562192201566392362",
        "name": "dans_dance_43",
        "animated": true
    },
    {
        "id": "1562192208721875005",
        "name": "dans_mitchuncensoredchickendance",
        "animated": true
    },
    {
        "id": "1562192215097217084",
        "name": "dans_jerrydanceballet",
        "animated": false
    },
    {
        "id": "1562192221338345672",
        "name": "dans_badtzmarudance",
        "animated": true
    },
    {
        "id": "1562192228539957368",
        "name": "dans_catgirl",
        "animated": true
    },
    {
        "id": "1562192234894327902",
        "name": "dans_miku_shiteyanyo_dance",
        "animated": true
    },
    {
        "id": "1562192242561785896",
        "name": "dans_walterjam",
        "animated": true
    },
    {
        "id": "1562192265449840784",
        "name": "dans_gnomedisco",
        "animated": true
    },
    {
        "id": "1562192272580284458",
        "name": "dans_bmodance",
        "animated": true
    },
    {
        "id": "1562192279958061078",
        "name": "dans_pepebanger",
        "animated": true
    },
    {
        "id": "1562192287889489980",
        "name": "dans_danceararagi",
        "animated": true
    },
    {
        "id": "1562192295502151724",
        "name": "dans_dancinghorsegroovy",
        "animated": true
    },
    {
        "id": "1562192304469446696",
        "name": "dans_goldfishjammies",
        "animated": true
    },
    {
        "id": "1562192311109165098",
        "name": "dans_chikavibe",
        "animated": true
    },
    {
        "id": "1562192318591799348",
        "name": "dans_dinodance",
        "animated": true
    },
    {
        "id": "1562192337625681960",
        "name": "dans_remm",
        "animated": true
    },
    {
        "id": "1562192346370801664",
        "name": "dans_alexadance",
        "animated": true
    },
    {
        "id": "1562192353232691260",
        "name": "skull_lightblueskullbow",
        "animated": false
    },
    {
        "id": "1562192359855493190",
        "name": "skull_greenskullbow",
        "animated": false
    },
    {
        "id": "1562192366985543741",
        "name": "skull_yellowskullbow",
        "animated": false
    },
    {
        "id": "1562192373864333332",
        "name": "skull_orangeskullbow",
        "animated": false
    },
    {
        "id": "1562192381221281904",
        "name": "skull_halloweenskull",
        "animated": false
    },
    {
        "id": "1562192388200599572",
        "name": "skull_pastelgothbadge",
        "animated": false
    },
    {
        "id": "1562192394873733202",
        "name": "skull_skull",
        "animated": false
    },
    {
        "id": "1562192402100265101",
        "name": "skull_skull_7",
        "animated": false
    },
    {
        "id": "1562192410459775156",
        "name": "skull_tattoo",
        "animated": true
    },
    {
        "id": "1562192417539498106",
        "name": "skull_gothiccup",
        "animated": false
    },
    {
        "id": "1562192425047298088",
        "name": "skull_darkgothicskullbag",
        "animated": false
    },
    {
        "id": "1562192431984676975",
        "name": "skull_punisher",
        "animated": false
    },
    {
        "id": "1562192439295348766",
        "name": "skull_takeashowergng",
        "animated": false
    },
    {
        "id": "1562192446274674838",
        "name": "skull_dai_gurren",
        "animated": false
    },
    {
        "id": "1562192452675440730",
        "name": "skull_gscskull",
        "animated": false
    },
    {
        "id": "1562192459943907459",
        "name": "skull_skullcatyay",
        "animated": false
    },
    {
        "id": "1562192466764103701",
        "name": "skull_skullcatsleepy",
        "animated": false
    },
    {
        "id": "1562192473558753280",
        "name": "skull_skullcatgimme",
        "animated": false
    },
    {
        "id": "1562192480429154404",
        "name": "skull_purpleheartskullbubble",
        "animated": false
    },
    {
        "id": "1562192487743754322",
        "name": "skull_greenheartskullbubble",
        "animated": false
    },
    {
        "id": "1562192495956201563",
        "name": "skull_whiteheartskullbubble",
        "animated": false
    },
    {
        "id": "1562192502696710234",
        "name": "skull_blueheartskullbubble",
        "animated": false
    },
    {
        "id": "1562192510162305065",
        "name": "skull_bocchison",
        "animated": false
    },
    {
        "id": "1562192516311162995",
        "name": "skull_lock",
        "animated": false
    },
    {
        "id": "1562192523424964709",
        "name": "skull_coffee",
        "animated": false
    },
    {
        "id": "1562192530379120660",
        "name": "skull_cuteskull",
        "animated": false
    },
    {
        "id": "1562192536704122976",
        "name": "skull_bunnyskull",
        "animated": true
    },
    {
        "id": "1562192543570067466",
        "name": "skull_doodleskulllove",
        "animated": false
    },
    {
        "id": "1562192550775750676",
        "name": "skull_doodleskull",
        "animated": false
    },
    {
        "id": "1562192557411139616",
        "name": "skull_skull_29",
        "animated": false
    },
    {
        "id": "1562192564604641391",
        "name": "skull_spiral",
        "animated": true
    },
    {
        "id": "1562192571164397620",
        "name": "skull_heart32",
        "animated": false
    },
    {
        "id": "1562192577879347310",
        "name": "skull_guitarpick",
        "animated": false
    },
    {
        "id": "1562192584552751116",
        "name": "skull_skullcry",
        "animated": false
    },
    {
        "id": "1562192591938654229",
        "name": "skull_skullhearts",
        "animated": false
    },
    {
        "id": "1562192607864688680",
        "name": "skull_skullshock",
        "animated": false
    },
    {
        "id": "1562192615376424990",
        "name": "skull_skullthink",
        "animated": false
    },
    {
        "id": "1562192622460731444",
        "name": "skull_skull_37",
        "animated": false
    },
    {
        "id": "1562192629263765634",
        "name": "skull_skull13",
        "animated": false
    },
    {
        "id": "1562192636155011112",
        "name": "skull_crow",
        "animated": false
    },
    {
        "id": "1562192643415474357",
        "name": "skull_book2",
        "animated": false
    },
    {
        "id": "1562192650952777858",
        "name": "skull_skull19",
        "animated": false
    },
    {
        "id": "1562192658691264583",
        "name": "skull_dead",
        "animated": false
    },
    {
        "id": "1562192665137909830",
        "name": "skull_skull_43",
        "animated": false
    },
    {
        "id": "1562192672125624460",
        "name": "skull_skull_44",
        "animated": true
    },
    {
        "id": "1562192681009160249",
        "name": "skull_skull12",
        "animated": false
    },
    {
        "id": "1562192687304540183",
        "name": "skull_skull_46",
        "animated": false
    },
    {
        "id": "1562192694053306408",
        "name": "skull_skeleton_horse",
        "animated": false
    },
    {
        "id": "1562192700772458517",
        "name": "skull_skull1",
        "animated": false
    },
    {
        "id": "1562192708590903406",
        "name": "skull_skull2",
        "animated": false
    },
    {
        "id": "1562192716127797329",
        "name": "skull_skull4",
        "animated": false
    },
    {
        "id": "1562192722801205330",
        "name": "skull_skull3",
        "animated": false
    },
    {
        "id": "1562192729721540749",
        "name": "skull_skull8",
        "animated": false
    },
    {
        "id": "1562192736482893954",
        "name": "skull_skull5",
        "animated": false
    },
    {
        "id": "1562192743025999991",
        "name": "skull_skull6",
        "animated": false
    },
    {
        "id": "1562192750001258506",
        "name": "skull_skull9",
        "animated": false
    },
    {
        "id": "1562192756565213284",
        "name": "skull_skull7",
        "animated": false
    },
    {
        "id": "1562192763414384721",
        "name": "skull_skull13_57",
        "animated": false
    },
    {
        "id": "1562192770008088637",
        "name": "skull_skull10",
        "animated": false
    },
    {
        "id": "1562192776819515442",
        "name": "skull_skull12_59",
        "animated": false
    },
    {
        "id": "1562192784000163882",
        "name": "ates_fire",
        "animated": true
    },
    {
        "id": "1562192790513913887",
        "name": "ates_lighter",
        "animated": true
    },
    {
        "id": "1562192797199499354",
        "name": "ates_firecat",
        "animated": false
    },
    {
        "id": "1562192804078162021",
        "name": "ates_dai_gurren",
        "animated": false
    },
    {
        "id": "1562192811271524432",
        "name": "ates_onfire",
        "animated": true
    },
    {
        "id": "1562192818078883861",
        "name": "ates_gscfire",
        "animated": false
    },
    {
        "id": "1562192825024516117",
        "name": "ates_fireybfdi",
        "animated": true
    },
    {
        "id": "1562192832595234826",
        "name": "ates_lossantoscoffee",
        "animated": false
    },
    {
        "id": "1562192839566434447",
        "name": "ates_fireeyes",
        "animated": false
    },
    {
        "id": "1562192846944079964",
        "name": "ates_gomapower",
        "animated": true
    },
    {
        "id": "1562192854942613715",
        "name": "ates_peachdino",
        "animated": false
    },
    {
        "id": "1562192862081187961",
        "name": "ates_firefox",
        "animated": false
    },
    {
        "id": "1562192868809121812",
        "name": "ates_firefoxbrowser",
        "animated": false
    },
    {
        "id": "1562192875800895558",
        "name": "ates_scfirework",
        "animated": false
    },
    {
        "id": "1562192883333730454",
        "name": "ates_fireflies",
        "animated": false
    },
    {
        "id": "1562192890699055204",
        "name": "ates_ssfirework",
        "animated": false
    },
    {
        "id": "1562192898253004900",
        "name": "ates_fire_16",
        "animated": true
    },
    {
        "id": "1562192904754176121",
        "name": "ates_firecool",
        "animated": false
    },
    {
        "id": "1562192911058210886",
        "name": "ates_niketravis",
        "animated": false
    },
    {
        "id": "1562192917634883655",
        "name": "ates_charizardflame",
        "animated": false
    },
    {
        "id": "1562192924391772201",
        "name": "ates_firefox_20",
        "animated": false
    },
    {
        "id": "1562192930779959488",
        "name": "ates_luna_fire",
        "animated": false
    },
    {
        "id": "1562192937155301419",
        "name": "ates_firethoughs",
        "animated": true
    },
    {
        "id": "1562192944331497494",
        "name": "ates_camp_fire",
        "animated": false
    },
    {
        "id": "1562192950774202378",
        "name": "ates_palantir",
        "animated": false
    },
    {
        "id": "1562192957350617241",
        "name": "ates_texta",
        "animated": false
    },
    {
        "id": "1562192964233592833",
        "name": "ates_textw",
        "animated": false
    },
    {
        "id": "1562192971187748884",
        "name": "ates_textc",
        "animated": false
    },
    {
        "id": "1562192978565402704",
        "name": "ates_textb",
        "animated": false
    },
    {
        "id": "1562192985733734460",
        "name": "ates_textf",
        "animated": false
    },
    {
        "id": "1562192993178488852",
        "name": "ates_textk",
        "animated": false
    },
    {
        "id": "1562193000266989789",
        "name": "ates_texti",
        "animated": false
    },
    {
        "id": "1562193007493775411",
        "name": "ates_textj",
        "animated": false
    },
    {
        "id": "1562193014741270529",
        "name": "ates_texte",
        "animated": false
    },
    {
        "id": "1562193021834104883",
        "name": "ates_textd",
        "animated": false
    },
    {
        "id": "1562193030566645841",
        "name": "ates_textg",
        "animated": false
    },
    {
        "id": "1562193037889900686",
        "name": "ates_texth",
        "animated": false
    },
    {
        "id": "1562193044919287939",
        "name": "ates_textl",
        "animated": false
    },
    {
        "id": "1562193051894415402",
        "name": "ates_textm",
        "animated": false
    },
    {
        "id": "1562193060631421040",
        "name": "ates_textn",
        "animated": false
    },
    {
        "id": "1562193067522392176",
        "name": "ates_texto",
        "animated": false
    },
    {
        "id": "1562193074388730026",
        "name": "ates_textp",
        "animated": false
    },
    {
        "id": "1562193081397284894",
        "name": "ates_textq",
        "animated": false
    },
    {
        "id": "1562193088414490684",
        "name": "ates_texts",
        "animated": false
    },
    {
        "id": "1562193095620042862",
        "name": "ates_textr",
        "animated": false
    },
    {
        "id": "1562193101987119177",
        "name": "ates_textt",
        "animated": false
    },
    {
        "id": "1562193109985792050",
        "name": "ates_textx",
        "animated": false
    },
    {
        "id": "1562193117317435483",
        "name": "ates_textu",
        "animated": false
    },
    {
        "id": "1562193124871118918",
        "name": "ates_textv",
        "animated": false
    },
    {
        "id": "1562193131477270578",
        "name": "ates_texty",
        "animated": false
    },
    {
        "id": "1562193138242687026",
        "name": "ates_textz",
        "animated": false
    },
    {
        "id": "1562193145679056906",
        "name": "ates_firering",
        "animated": false
    },
    {
        "id": "1562193152297799803",
        "name": "ates_grrargh",
        "animated": false
    },
    {
        "id": "1562193159348293672",
        "name": "ates_fire_53",
        "animated": false
    },
    {
        "id": "1562193165790748732",
        "name": "ates_nodejs",
        "animated": false
    },
    {
        "id": "1562193172224806922",
        "name": "ates_fire_wizard",
        "animated": false
    },
    {
        "id": "1562193180911345775",
        "name": "ates_firedemon",
        "animated": false
    },
    {
        "id": "1562193187672694884",
        "name": "ates_fireman",
        "animated": false
    },
    {
        "id": "1562193194752679976",
        "name": "ates_rezecalm",
        "animated": false
    },
    {
        "id": "1562193202449088542",
        "name": "ates_jinx",
        "animated": true
    },
    {
        "id": "1562213170985173065",
        "name": "shinystar",
        "animated": false
    },
    {
        "id": "1562213173040382087",
        "name": "shinystar_1",
        "animated": false
    },
    {
        "id": "1562213175548584126",
        "name": "shinystar_2",
        "animated": false
    },
    {
        "id": "1562213177536544788",
        "name": "shinystar_3",
        "animated": false
    },
    {
        "id": "1562213179566723192",
        "name": "shinystar_4",
        "animated": false
    },
    {
        "id": "1562213181844099204",
        "name": "shinystar_5",
        "animated": false
    },
    {
        "id": "1562213183580541028",
        "name": "shinystar_6",
        "animated": false
    },
    {
        "id": "1562213185849925753",
        "name": "shinystar_7",
        "animated": false
    },
    {
        "id": "1562213188559175740",
        "name": "shinystar_8",
        "animated": false
    },
    {
        "id": "1562213190505332800",
        "name": "shinystar_9",
        "animated": false
    },
    {
        "id": "1562213192158023742",
        "name": "shinystar_10",
        "animated": false
    },
    {
        "id": "1562213194712350871",
        "name": "shinystar_11",
        "animated": false
    },
    {
        "id": "1562213197572735026",
        "name": "shinystar_12",
        "animated": false
    },
    {
        "id": "1562213199774752863",
        "name": "shinystar_13",
        "animated": false
    },
    {
        "id": "1562213201570168984",
        "name": "shinystar_14",
        "animated": false
    },
    {
        "id": "1562213203725778994",
        "name": "shinystar_15",
        "animated": false
    },
    {
        "id": "1562213205768536128",
        "name": "shinystar_16",
        "animated": false
    },
    {
        "id": "1562213208079605782",
        "name": "shinystar_17",
        "animated": false
    },
    {
        "id": "1562213210197852273",
        "name": "shinystar_18",
        "animated": false
    },
    {
        "id": "1565627781893853248",
        "name": "sans_yonca",
        "animated": false
    },
    {
        "id": "1565627831504080966",
        "name": "sans_sonsuzluk",
        "animated": false
    },
    {
        "id": "1565627834565660762",
        "name": "sans_kumsaati",
        "animated": false
    },
    {
        "id": "1565627924911099994",
        "name": "canta_sirt",
        "animated": false
    },
    {
        "id": "1565627966157758604",
        "name": "ampul_fikir",
        "animated": false
    },
    {
        "id": "1565627968913416302",
        "name": "not_defteri",
        "animated": false
    },
    {
        "id": "1567564493704273961",
        "name": "yk_owocat",
        "animated": false
    },
    {
        "id": "1567564917500936262",
        "name": "kannawhat",
        "animated": false
    },
    {
        "id": "1567564923922288651",
        "name": "ikillu",
        "animated": false
    },
    {
        "id": "1567564931078037504",
        "name": "oof",
        "animated": false
    },
    {
        "id": "1567564937327550687",
        "name": "thinksmart",
        "animated": false
    },
    {
        "id": "1567564943727796317",
        "name": "partyblob",
        "animated": true
    },
    {
        "id": "1567564950401191986",
        "name": "angeryping",
        "animated": true
    },
    {
        "id": "1567564956965150750",
        "name": "10outof10",
        "animated": false
    },
    {
        "id": "1567564963193561181",
        "name": "no_u",
        "animated": false
    },
    {
        "id": "1567564970059759626",
        "name": "slavthink",
        "animated": false
    },
    {
        "id": "1567564976699351063",
        "name": "plantrub",
        "animated": true
    },
    {
        "id": "1567564983624142900",
        "name": "juicebox",
        "animated": false
    },
    {
        "id": "1567564990024650903",
        "name": "owocat",
        "animated": false
    },
    {
        "id": "1567564996303396964",
        "name": "lewdmegumin",
        "animated": false
    },
    {
        "id": "1567565003110879344",
        "name": "smilingwithhearts",
        "animated": false
    },
    {
        "id": "1567565009452662945",
        "name": "blurryeyes",
        "animated": false
    },
    {
        "id": "1567565015584612403",
        "name": "owo",
        "animated": false
    },
    {
        "id": "1567565022320795679",
        "name": "eggplanthand",
        "animated": false
    },
    {
        "id": "1567565029174153316",
        "name": "ecstasy",
        "animated": false
    },
    {
        "id": "1567565061910827191",
        "name": "catdance",
        "animated": true
    },
    {
        "id": "1567565068491559032",
        "name": "ptrap",
        "animated": false
    },
    {
        "id": "1567565077903712346",
        "name": "pepodance",
        "animated": true
    },
    {
        "id": "1567565084073529405",
        "name": "nope",
        "animated": false
    },
    {
        "id": "1567565090482557039",
        "name": "thinkingblackguy",
        "animated": false
    },
    {
        "id": "1567565096987660369",
        "name": "awoo",
        "animated": false
    },
    {
        "id": "1567565103342030919",
        "name": "feelsbadman",
        "animated": false
    },
    {
        "id": "1567565109658779678",
        "name": "boigif",
        "animated": true
    },
    {
        "id": "1567565116013150359",
        "name": "kannabear",
        "animated": false
    },
    {
        "id": "1567565123554381885",
        "name": "kys",
        "animated": false
    },
    {
        "id": "1567565129803894884",
        "name": "pikachufacepalm",
        "animated": false
    },
    {
        "id": "1567565136409927882",
        "name": "mlgdab",
        "animated": false
    },
    {
        "id": "1567565142487597118",
        "name": "kannafu",
        "animated": false
    },
    {
        "id": "1567565148896370730",
        "name": "kannakms",
        "animated": false
    },
    {
        "id": "1567565156337066048",
        "name": "succanimated",
        "animated": true
    },
    {
        "id": "1567565163161452695",
        "name": "02smug",
        "animated": false
    },
    {
        "id": "1567565169440063608",
        "name": "awweyes",
        "animated": false
    },
    {
        "id": "1567565175811342486",
        "name": "thonk",
        "animated": false
    },
    {
        "id": "1567565208350621696",
        "name": "prip",
        "animated": false
    },
    {
        "id": "1567565214474575934",
        "name": "senpai",
        "animated": false
    },
    {
        "id": "1567565220996583454",
        "name": "funkyparrot",
        "animated": true
    },
    {
        "id": "1567565227699208232",
        "name": "kannafreeze",
        "animated": false
    },
    {
        "id": "1567565235492233287",
        "name": "kannawave",
        "animated": false
    },
    {
        "id": "1567565241431363788",
        "name": "hyperneko",
        "animated": true
    },
    {
        "id": "1567565248557355120",
        "name": "pingturtle",
        "animated": false
    },
    {
        "id": "1567565254857203834",
        "name": "monika",
        "animated": false
    },
    {
        "id": "1567565261140262913",
        "name": "monkas",
        "animated": false
    },
    {
        "id": "1567565269315092570",
        "name": "kannapat",
        "animated": false
    },
    {
        "id": "1567565275547697317",
        "name": "gwnoneangryping",
        "animated": false
    },
    {
        "id": "1567565282271170661",
        "name": "tsundere",
        "animated": false
    },
    {
        "id": "1567565315083346033",
        "name": "1000",
        "animated": false
    },
    {
        "id": "1567565321777320106",
        "name": "spinthink",
        "animated": true
    },
    {
        "id": "1567565328152793178",
        "name": "yuri",
        "animated": false
    },
    {
        "id": "1567565334679134258",
        "name": "kawaii",
        "animated": false
    },
    {
        "id": "1567565341230366853",
        "name": "owosneaky",
        "animated": false
    },
    {
        "id": "1567565347970879610",
        "name": "uwu",
        "animated": false
    },
    {
        "id": "1567565354224582666",
        "name": "blobkittenknife",
        "animated": false
    },
    {
        "id": "1567565360448934038",
        "name": "dab",
        "animated": false
    },
    {
        "id": "1567565367013023846",
        "name": "distortedlaughter",
        "animated": false
    },
    {
        "id": "1567565373623107756",
        "name": "mmmdasnice",
        "animated": true
    },
    {
        "id": "1567565380229013716",
        "name": "eggplanthand_animated",
        "animated": true
    },
    {
        "id": "1567565386331717842",
        "name": "psin",
        "animated": false
    },
    {
        "id": "1567565394598830301",
        "name": "ahegao",
        "animated": false
    },
    {
        "id": "1567565401020305458",
        "name": "slam",
        "animated": true
    },
    {
        "id": "1567565407231938560",
        "name": "dude",
        "animated": false
    },
    {
        "id": "1567565413603213425",
        "name": "facepalm",
        "animated": false
    },
    {
        "id": "1567565421278662687",
        "name": "animebooty",
        "animated": true
    },
    {
        "id": "1567565427788357642",
        "name": "ghostbooooo",
        "animated": false
    },
    {
        "id": "1567565434440388704",
        "name": "yourshoesareuntied",
        "animated": false
    },
    {
        "id": "1567565440455024652",
        "name": "foxlaff",
        "animated": false
    },
    {
        "id": "1567565448189575168",
        "name": "hyperangry",
        "animated": false
    },
    {
        "id": "1567565455198257274",
        "name": "kannasip",
        "animated": false
    },
    {
        "id": "1567565461690916874",
        "name": "pusheenblob",
        "animated": false
    },
    {
        "id": "1567565468489748602",
        "name": "pwease",
        "animated": false
    },
    {
        "id": "1567565475419005130",
        "name": "blobblewobble",
        "animated": true
    },
    {
        "id": "1567565481777561622",
        "name": "gasmic",
        "animated": false
    },
    {
        "id": "1567565488370749502",
        "name": "blobcorn",
        "animated": false
    },
    {
        "id": "1567565494565867562",
        "name": "monkashoot",
        "animated": true
    },
    {
        "id": "1567565502606217246",
        "name": "kek",
        "animated": false
    },
    {
        "id": "1567565509749375149",
        "name": "tohrupoint",
        "animated": false
    },
    {
        "id": "1567565515977785477",
        "name": "kawaii2",
        "animated": false
    },
    {
        "id": "1567565523036930173",
        "name": "animeahhhhh",
        "animated": true
    },
    {
        "id": "1567565532692086937",
        "name": "saltshake",
        "animated": true
    },
    {
        "id": "1567565544587141260",
        "name": "blobevil",
        "animated": false
    },
    {
        "id": "1567565551121862686",
        "name": "huh",
        "animated": false
    },
    {
        "id": "1567565557127979106",
        "name": "inlove",
        "animated": true
    },
    {
        "id": "1567565616716578876",
        "name": "rolf",
        "animated": false
    },
    {
        "id": "1567565625084223578",
        "name": "whatthe",
        "animated": false
    },
    {
        "id": "1567565631254175868",
        "name": "owoawoo",
        "animated": false
    },
    {
        "id": "1567565637889560686",
        "name": "succ",
        "animated": false
    },
    {
        "id": "1567565645623853167",
        "name": "amusing",
        "animated": false
    },
    {
        "id": "1567565652456378518",
        "name": "superdepressed",
        "animated": false
    },
    {
        "id": "1567565659334778980",
        "name": "bulbaowo",
        "animated": false
    },
    {
        "id": "1567565667874504834",
        "name": "angershake",
        "animated": true
    },
    {
        "id": "1567565674669150340",
        "name": "ogtriggered",
        "animated": false
    },
    {
        "id": "1567565681342546040",
        "name": "cooldoge",
        "animated": true
    },
    {
        "id": "1567565687549857995",
        "name": "02smile",
        "animated": false
    },
    {
        "id": "1567565695385075742",
        "name": "squiddab",
        "animated": false
    },
    {
        "id": "1567565702561533972",
        "name": "nicogao",
        "animated": false
    },
    {
        "id": "1567565709029019659",
        "name": "nicodab",
        "animated": false
    },
    {
        "id": "1567565715467407441",
        "name": "owocry",
        "animated": false
    },
    {
        "id": "1567565721771450481",
        "name": "madokalewd",
        "animated": false
    },
    {
        "id": "1567565730705051668",
        "name": "sataniathumbsup",
        "animated": false
    },
    {
        "id": "1567565737235710033",
        "name": "think_fish",
        "animated": false
    },
    {
        "id": "1567565744542064872",
        "name": "xd",
        "animated": true
    },
    {
        "id": "1567565759201157230",
        "name": "remkiss",
        "animated": false
    },
    {
        "id": "1567565791916855397",
        "name": "natsuki",
        "animated": false
    },
    {
        "id": "1567565798267027547",
        "name": "pepekms",
        "animated": false
    },
    {
        "id": "1567565804730458162",
        "name": "knuckles",
        "animated": false
    },
    {
        "id": "1567565810937892954",
        "name": "squee",
        "animated": false
    },
    {
        "id": "1567565817623875744",
        "name": "bowsette",
        "animated": false
    },
    {
        "id": "1567565824137625621",
        "name": "cringeharold",
        "animated": false
    },
    {
        "id": "1567565830965956699",
        "name": "spongebobidc",
        "animated": true
    },
    {
        "id": "1567565837571850280",
        "name": "kittycat",
        "animated": true
    },
    {
        "id": "1567565869767336099",
        "name": "nou",
        "animated": false
    },
    {
        "id": "1567565876448723025",
        "name": "anibanned",
        "animated": true
    },
    {
        "id": "1567565882912407764",
        "name": "aniknuckles",
        "animated": true
    },
    {
        "id": "1567565889425903806",
        "name": "reee",
        "animated": true
    },
    {
        "id": "1567565895902175302",
        "name": "cheers",
        "animated": false
    },
    {
        "id": "1567565902000422972",
        "name": "kannaspook",
        "animated": false
    },
    {
        "id": "1567565908413517936",
        "name": "blobnomcookie",
        "animated": false
    },
    {
        "id": "1567565914247929871",
        "name": "bongocat",
        "animated": true
    },
    {
        "id": "1567565922623946752",
        "name": "dogdance",
        "animated": true
    },
    {
        "id": "1567565929393422386",
        "name": "aniguns",
        "animated": false
    },
    {
        "id": "1567565935701655572",
        "name": "milkyboy",
        "animated": false
    },
    {
        "id": "1567565943037624372",
        "name": "aniblobpeak",
        "animated": true
    },
    {
        "id": "1567565948980961429",
        "name": "kurumiscreaming",
        "animated": false
    },
    {
        "id": "1567565955767468082",
        "name": "crowwatching",
        "animated": false
    },
    {
        "id": "1567565962142679162",
        "name": "whatheck",
        "animated": true
    },
    {
        "id": "1567565968526282913",
        "name": "gwnanamirinwave",
        "animated": false
    },
    {
        "id": "1567565974708691098",
        "name": "raccoon",
        "animated": false
    },
    {
        "id": "1567565981788934194",
        "name": "ping",
        "animated": false
    },
    {
        "id": "1567565988407545918",
        "name": "discordhype",
        "animated": true
    },
    {
        "id": "1567565994807787630",
        "name": "blobaww",
        "animated": false
    },
    {
        "id": "1567566001195712633",
        "name": "kannablob",
        "animated": false
    },
    {
        "id": "1567566007566999787",
        "name": "owonervous",
        "animated": false
    },
    {
        "id": "1567566014495981682",
        "name": "zombie",
        "animated": false
    },
    {
        "id": "1567566022100394126",
        "name": "noanimepenguin",
        "animated": false
    },
    {
        "id": "1567566028790046881",
        "name": "nekowha",
        "animated": false
    },
    {
        "id": "1567566035207454740",
        "name": "trolldance",
        "animated": true
    },
    {
        "id": "1567566042522456065",
        "name": "triggered",
        "animated": false
    },
    {
        "id": "1567566049031758047",
        "name": "weeeb",
        "animated": false
    },
    {
        "id": "1567566058548760628",
        "name": "kiritohmm",
        "animated": false
    },
    {
        "id": "1567566064756330617",
        "name": "over_dabbing",
        "animated": false
    },
    {
        "id": "1567566071064698941",
        "name": "nitro",
        "animated": false
    },
    {
        "id": "1567566078291484784",
        "name": "cuddlemabel",
        "animated": true
    },
    {
        "id": "1567566084880601108",
        "name": "pingreee",
        "animated": false
    },
    {
        "id": "1567566091243233360",
        "name": "angry",
        "animated": false
    },
    {
        "id": "1567566097480417400",
        "name": "bakabaka",
        "animated": false
    },
    {
        "id": "1567566103981596672",
        "name": "blobowo",
        "animated": false
    },
    {
        "id": "1567566111753502862",
        "name": "yeetusdeletusdance",
        "animated": true
    },
    {
        "id": "1567566118095294484",
        "name": "nekolove",
        "animated": false
    },
    {
        "id": "1567566125712023602",
        "name": "koi",
        "animated": false
    },
    {
        "id": "1567566132033097950",
        "name": "eggblow",
        "animated": false
    },
    {
        "id": "1567566138584342658",
        "name": "cathearteyes",
        "animated": false
    },
    {
        "id": "1567566144821264454",
        "name": "dittohype",
        "animated": true
    },
    {
        "id": "1567566150861193379",
        "name": "pepepopcorn",
        "animated": true
    },
    {
        "id": "1567566157907628084",
        "name": "angryawooglitch",
        "animated": true
    },
    {
        "id": "1567566164580769873",
        "name": "corringasm",
        "animated": false
    },
    {
        "id": "1567566172113608704",
        "name": "life_is_thonkless",
        "animated": false
    },
    {
        "id": "1567566179273408563",
        "name": "sataniacry",
        "animated": true
    },
    {
        "id": "1567566186013794535",
        "name": "nomparty",
        "animated": true
    },
    {
        "id": "1567566194687606857",
        "name": "pingwhat",
        "animated": false
    },
    {
        "id": "1567566201880707072",
        "name": "anirainbowblob",
        "animated": true
    },
    {
        "id": "1567566209681989752",
        "name": "pepegun",
        "animated": false
    },
    {
        "id": "1567566215982092298",
        "name": "sayori",
        "animated": false
    },
    {
        "id": "1567566224412508181",
        "name": "fortnite",
        "animated": false
    },
    {
        "id": "1567566231140302968",
        "name": "lulolumfao_flat",
        "animated": false
    },
    {
        "id": "1567566238194868274",
        "name": "cry",
        "animated": false
    },
    {
        "id": "1567566244843094137",
        "name": "whenlifegetsatyou",
        "animated": false
    },
    {
        "id": "1567566251893456897",
        "name": "cute_dance",
        "animated": true
    },
    {
        "id": "1567566285523648583",
        "name": "confusedwat",
        "animated": false
    },
    {
        "id": "1567566291924156578",
        "name": "kyucry",
        "animated": false
    },
    {
        "id": "1567566298085335172",
        "name": "bloblove",
        "animated": false
    },
    {
        "id": "1567566304162881588",
        "name": "joyrow",
        "animated": true
    },
    {
        "id": "1567566310802727092",
        "name": "blobhang",
        "animated": true
    },
    {
        "id": "1567566317081600040",
        "name": "cattoblush",
        "animated": false
    },
    {
        "id": "1567566323406479444",
        "name": "jumptits",
        "animated": true
    },
    {
        "id": "1567566329840541736",
        "name": "feelstriedman",
        "animated": false
    },
    {
        "id": "1567566336370937927",
        "name": "annalewd",
        "animated": false
    },
    {
        "id": "1567566342910124153",
        "name": "blobhyperthink",
        "animated": false
    },
    {
        "id": "1567566349884989450",
        "name": "wannadie",
        "animated": false
    },
    {
        "id": "1567566358588170362",
        "name": "kdankshep",
        "animated": true
    },
    {
        "id": "1567566365735518278",
        "name": "evilpatrick",
        "animated": false
    },
    {
        "id": "1567566373033480222",
        "name": "anismart",
        "animated": true
    },
    {
        "id": "1567566379559821493",
        "name": "blobspearpeek",
        "animated": false
    },
    {
        "id": "1567566386635481088",
        "name": "thinkingsayori",
        "animated": false
    },
    {
        "id": "1567566393170202644",
        "name": "aniping",
        "animated": true
    },
    {
        "id": "1567566399642271897",
        "name": "cupcake",
        "animated": false
    },
    {
        "id": "1567566405874749572",
        "name": "feelstoopingedman",
        "animated": false
    },
    {
        "id": "1567566412187443240",
        "name": "ramkiss",
        "animated": false
    },
    {
        "id": "1567566418436948018",
        "name": "hehe",
        "animated": false
    },
    {
        "id": "1567566424682012672",
        "name": "tohrusmug",
        "animated": false
    },
    {
        "id": "1567566430952628374",
        "name": "thinkingfast",
        "animated": false
    },
    {
        "id": "1567566439580176434",
        "name": "natsukilenny",
        "animated": false
    },
    {
        "id": "1567566450615648288",
        "name": "2bgasm",
        "animated": false
    },
    {
        "id": "1567566457603366973",
        "name": "orange_justice",
        "animated": true
    },
    {
        "id": "1567566463907405834",
        "name": "owlgg",
        "animated": false
    },
    {
        "id": "1567566470148395159",
        "name": "pepehands",
        "animated": false
    },
    {
        "id": "1567566476007706646",
        "name": "pusheencompute",
        "animated": true
    },
    {
        "id": "1567566482634965193",
        "name": "thatswhereyourewrong",
        "animated": false
    },
    {
        "id": "1567566489815351388",
        "name": "d20",
        "animated": false
    },
    {
        "id": "1567566498241843314",
        "name": "coffee",
        "animated": false
    },
    {
        "id": "1567566504877232188",
        "name": "pkys",
        "animated": false
    },
    {
        "id": "1567566511080603731",
        "name": "discord_icon",
        "animated": false
    },
    {
        "id": "1567566519368679434",
        "name": "annaheart",
        "animated": false
    },
    {
        "id": "1567566526121386035",
        "name": "nyeaahh",
        "animated": false
    },
    {
        "id": "1567566533234921572",
        "name": "shooter",
        "animated": false
    },
    {
        "id": "1567566539635294388",
        "name": "aniblobpopcorn",
        "animated": true
    },
    {
        "id": "1567566545977217217",
        "name": "nopemonkey",
        "animated": true
    },
    {
        "id": "1567566552197234900",
        "name": "ditto",
        "animated": true
    },
    {
        "id": "1567566558421717073",
        "name": "420",
        "animated": false
    },
    {
        "id": "1567566565535125586",
        "name": "fghjkl",
        "animated": true
    },
    {
        "id": "1567566572283895868",
        "name": "cheesypizza",
        "animated": false
    },
    {
        "id": "1567566579397304330",
        "name": "akatsukiangry",
        "animated": false
    },
    {
        "id": "1567566586749915237",
        "name": "baldidespacito",
        "animated": true
    },
    {
        "id": "1567566593561722965",
        "name": "squidward_dab",
        "animated": true
    },
    {
        "id": "1567566600503164988",
        "name": "margekrump",
        "animated": false
    },
    {
        "id": "1567566606891089920",
        "name": "nekobyebye",
        "animated": false
    },
    {
        "id": "1567566613165908090",
        "name": "sagirishy",
        "animated": false
    },
    {
        "id": "1567566619700363305",
        "name": "kyuhide",
        "animated": false
    },
    {
        "id": "1567566625635565711",
        "name": "kyuhearty",
        "animated": false
    },
    {
        "id": "1567566634233630771",
        "name": "peachy",
        "animated": false
    },
    {
        "id": "1567566640315506829",
        "name": "peperain",
        "animated": true
    },
    {
        "id": "1567566647441621135",
        "name": "fire",
        "animated": true
    },
    {
        "id": "1567566653938602095",
        "name": "kappa",
        "animated": false
    },
    {
        "id": "1567566660338978907",
        "name": "thanosdaddy",
        "animated": false
    },
    {
        "id": "1567566667700248699",
        "name": "squidwarddance",
        "animated": true
    },
    {
        "id": "1567566674226450573",
        "name": "confetti",
        "animated": true
    },
    {
        "id": "1567566680643604490",
        "name": "theperfectahegao",
        "animated": false
    },
    {
        "id": "1567566687585304616",
        "name": "cryingcool",
        "animated": false
    },
    {
        "id": "1567566693742415874",
        "name": "drakeban",
        "animated": false
    },
    {
        "id": "1567566700407165171",
        "name": "navi",
        "animated": false
    },
    {
        "id": "1567566706996543598",
        "name": "crowthink",
        "animated": false
    },
    {
        "id": "1567566713678204948",
        "name": "fuzzycuffs",
        "animated": false
    },
    {
        "id": "1567566720556597289",
        "name": "blobshake",
        "animated": true
    },
    {
        "id": "1567566727246643210",
        "name": "killme",
        "animated": false
    },
    {
        "id": "1567566734150598796",
        "name": "ez",
        "animated": false
    },
    {
        "id": "1567566741284855880",
        "name": "aquacry",
        "animated": false
    },
    {
        "id": "1567566747765047407",
        "name": "blobkiss",
        "animated": false
    },
    {
        "id": "1567566754463350964",
        "name": "maniacal",
        "animated": false
    },
    {
        "id": "1567566760838963403",
        "name": "wat",
        "animated": false
    },
    {
        "id": "1567566769705590966",
        "name": "skelewhy",
        "animated": false
    },
    {
        "id": "1567566775930064936",
        "name": "nero_ping",
        "animated": false
    },
    {
        "id": "1567566782229647481",
        "name": "69_emoji",
        "animated": false
    },
    {
        "id": "1567566789188124772",
        "name": "awkwardkid",
        "animated": true
    },
    {
        "id": "1567566796268245212",
        "name": "blobrave",
        "animated": true
    },
    {
        "id": "1567566802685395034",
        "name": "birdupvote",
        "animated": true
    },
    {
        "id": "1567566809081712730",
        "name": "dankjerry",
        "animated": false
    },
    {
        "id": "1567566816304300173",
        "name": "pepehmm",
        "animated": true
    },
    {
        "id": "1567566823099080784",
        "name": "parrot_ception",
        "animated": true
    },
    {
        "id": "1567566830283923556",
        "name": "flandre_laugh",
        "animated": false
    },
    {
        "id": "1567566837259182160",
        "name": "blobeat",
        "animated": true
    },
    {
        "id": "1567566843542241392",
        "name": "pnani",
        "animated": false
    },
    {
        "id": "1567566850269642882",
        "name": "kannaohh",
        "animated": false
    },
    {
        "id": "1567566856745783306",
        "name": "angerykirby",
        "animated": false
    },
    {
        "id": "1567566863054143578",
        "name": "yingyang",
        "animated": false
    },
    {
        "id": "1567566869236424764",
        "name": "annoyingmiddlefinger",
        "animated": false
    },
    {
        "id": "1567566875104383110",
        "name": "cunt",
        "animated": false
    },
    {
        "id": "1567566882062729349",
        "name": "pandapingree",
        "animated": true
    },
    {
        "id": "1567566888207122445",
        "name": "002_lurk",
        "animated": false
    },
    {
        "id": "1567566894645383360",
        "name": "pusheennoodles",
        "animated": true
    },
    {
        "id": "1567566903449223229",
        "name": "smirksweat",
        "animated": false
    },
    {
        "id": "1567566910348857406",
        "name": "youtried",
        "animated": true
    },
    {
        "id": "1567566917554937909",
        "name": "popukothonkrope",
        "animated": false
    },
    {
        "id": "1567566925998067772",
        "name": "pokeball",
        "animated": false
    },
    {
        "id": "1567566958621364325",
        "name": "deletethis",
        "animated": false
    },
    {
        "id": "1567566964941914132",
        "name": "benis",
        "animated": false
    },
    {
        "id": "1567566970969268377",
        "name": "tachi_happi",
        "animated": false
    },
    {
        "id": "1567566977566773248",
        "name": "success",
        "animated": false
    },
    {
        "id": "1567566984307023882",
        "name": "tsumiki",
        "animated": true
    },
    {
        "id": "1567566991005319230",
        "name": "hypesquad",
        "animated": false
    },
    {
        "id": "1567566997430997072",
        "name": "pogchamp",
        "animated": false
    },
    {
        "id": "1567567003659665511",
        "name": "nice",
        "animated": false
    },
    {
        "id": "1567567009896595517",
        "name": "bancat",
        "animated": false
    },
    {
        "id": "1567567017387495504",
        "name": "mememe_dance",
        "animated": true
    },
    {
        "id": "1567567023767167138",
        "name": "kyucup",
        "animated": false
    },
    {
        "id": "1567567030712799263",
        "name": "pepegamer",
        "animated": false
    },
    {
        "id": "1567567037243457616",
        "name": "dokdokihorihori",
        "animated": true
    },
    {
        "id": "1567567044595941436",
        "name": "clapclap",
        "animated": true
    },
    {
        "id": "1567567050686079157",
        "name": "homerhide",
        "animated": true
    },
    {
        "id": "1567567057279520798",
        "name": "powo",
        "animated": false
    },
    {
        "id": "1567567067115163850",
        "name": "hmmm",
        "animated": false
    },
    {
        "id": "1567567075055243365",
        "name": "pepeok",
        "animated": false
    },
    {
        "id": "1567567081350766613",
        "name": "mafulove",
        "animated": false
    },
    {
        "id": "1567567088485408808",
        "name": "its_a_trap",
        "animated": false
    },
    {
        "id": "1567567095724511333",
        "name": "pusheenlove",
        "animated": true
    },
    {
        "id": "1567567103228252211",
        "name": "phatdab",
        "animated": true
    },
    {
        "id": "1567567109892866129",
        "name": "suffer_in_love",
        "animated": false
    },
    {
        "id": "1567567116993831044",
        "name": "pubg",
        "animated": false
    },
    {
        "id": "1567567123369304144",
        "name": "praise",
        "animated": false
    },
    {
        "id": "1567567129841246352",
        "name": "pnegativeone",
        "animated": false
    },
    {
        "id": "1567567136891736135",
        "name": "blobpeek",
        "animated": false
    },
    {
        "id": "1567567143304695858",
        "name": "smillingzerotwo",
        "animated": false
    },
    {
        "id": "1567567149709398086",
        "name": "discordpartner",
        "animated": false
    },
    {
        "id": "1567567155942264902",
        "name": "tomydrink",
        "animated": false
    },
    {
        "id": "1567567162283921459",
        "name": "bananal",
        "animated": false
    },
    {
        "id": "1567567170530054154",
        "name": "pepepls",
        "animated": true
    },
    {
        "id": "1567567177111044327",
        "name": "blobstop",
        "animated": false
    },
    {
        "id": "1567567183645638746",
        "name": "akarithink",
        "animated": false
    },
    {
        "id": "1567567189899223211",
        "name": "goodmorning",
        "animated": false
    },
    {
        "id": "1567567196929138790",
        "name": "jibrilwant",
        "animated": false
    },
    {
        "id": "1567567205665743109",
        "name": "kannacurious",
        "animated": false
    },
    {
        "id": "1567567212040945825",
        "name": "bowsettegasm",
        "animated": false
    },
    {
        "id": "1567567218768744471",
        "name": "boigiffixed",
        "animated": true
    },
    {
        "id": "1567567226721017907",
        "name": "guessillthonk",
        "animated": false
    },
    {
        "id": "1567567233318654022",
        "name": "kyulove",
        "animated": false
    },
    {
        "id": "1567567239757037658",
        "name": "kyusad",
        "animated": false
    },
    {
        "id": "1567567246581170247",
        "name": "butt_gala",
        "animated": true
    },
    {
        "id": "1567567253241860156",
        "name": "blobbanhammer",
        "animated": true
    },
    {
        "id": "1567567260061536327",
        "name": "mood",
        "animated": false
    },
    {
        "id": "1567567266315370608",
        "name": "pridesparkleheart",
        "animated": false
    },
    {
        "id": "1567567273911263375",
        "name": "thinkloading",
        "animated": true
    },
    {
        "id": "1567567280429076591",
        "name": "speechlessblush",
        "animated": false
    },
    {
        "id": "1567567287781957875",
        "name": "mashaupset",
        "animated": false
    },
    {
        "id": "1567567294576726138",
        "name": "no",
        "animated": false
    },
    {
        "id": "1567567301308580021",
        "name": "yallneedjesus",
        "animated": false
    },
    {
        "id": "1567567308539433041",
        "name": "excusemewtf",
        "animated": true
    },
    {
        "id": "1567567314809782313",
        "name": "racist",
        "animated": false
    },
    {
        "id": "1567567321441243136",
        "name": "awooreeee",
        "animated": false
    },
    {
        "id": "1567567328281886752",
        "name": "squirtleniceahah",
        "animated": false
    },
    {
        "id": "1567567335076794449",
        "name": "hardon",
        "animated": false
    },
    {
        "id": "1567567344543338496",
        "name": "pandasnake",
        "animated": false
    },
    {
        "id": "1567567351031795934",
        "name": "doge",
        "animated": false
    },
    {
        "id": "1567567357306470400",
        "name": "drakeping",
        "animated": false
    },
    {
        "id": "1567567363933601912",
        "name": "p0",
        "animated": false
    },
    {
        "id": "1567567369755435220",
        "name": "overwatch",
        "animated": false
    },
    {
        "id": "1567567376587948152",
        "name": "wrongmark",
        "animated": false
    },
    {
        "id": "1567567383122550904",
        "name": "thonkspin",
        "animated": true
    },
    {
        "id": "1567567389497892874",
        "name": "leavingserver",
        "animated": false
    },
    {
        "id": "1567567396175355995",
        "name": "lennyblob",
        "animated": false
    },
    {
        "id": "1567567402634580129",
        "name": "whatdid",
        "animated": false
    },
    {
        "id": "1567567408766517464",
        "name": "melsmug",
        "animated": false
    },
    {
        "id": "1567567415678869555",
        "name": "feelspepoclap",
        "animated": true
    },
    {
        "id": "1567567422175576194",
        "name": "lenny",
        "animated": false
    },
    {
        "id": "1567567428584603759",
        "name": "vmad",
        "animated": true
    },
    {
        "id": "1567567435270201454",
        "name": "smugspongebob",
        "animated": false
    },
    {
        "id": "1567567442731860138",
        "name": "bobdance",
        "animated": true
    },
    {
        "id": "1567567449325572168",
        "name": "awooo",
        "animated": false
    },
    {
        "id": "1567567455956500620",
        "name": "kannapeer",
        "animated": false
    },
    {
        "id": "1567567462717853849",
        "name": "kannawant",
        "animated": false
    },
    {
        "id": "1567567469890113779",
        "name": "coy",
        "animated": false
    },
    {
        "id": "1567567478828302357",
        "name": "mrskeltal",
        "animated": false
    },
    {
        "id": "1567567485329477803",
        "name": "intsl_troll_tom",
        "animated": false
    },
    {
        "id": "1567567491989766184",
        "name": "madrage",
        "animated": false
    },
    {
        "id": "1567567498344267797",
        "name": "kagerouhappy",
        "animated": false
    },
    {
        "id": "1567567504660889620",
        "name": "peepoping",
        "animated": false
    },
    {
        "id": "1567567511174648003",
        "name": "victoryroyale",
        "animated": false
    },
    {
        "id": "1567567517600186591",
        "name": "kyutired",
        "animated": false
    },
    {
        "id": "1567567524659200072",
        "name": "cat_ft",
        "animated": false
    },
    {
        "id": "1567567531034681354",
        "name": "peepowoopantsu",
        "animated": false
    },
    {
        "id": "1567567537200177265",
        "name": "discordtrollface",
        "animated": false
    },
    {
        "id": "1567567543890219101",
        "name": "wokepepe",
        "animated": false
    },
    {
        "id": "1567567551746285760",
        "name": "pepesip",
        "animated": true
    },
    {
        "id": "1567567559895687298",
        "name": "wack",
        "animated": false
    },
    {
        "id": "1567567566753235025",
        "name": "tsutail",
        "animated": true
    },
    {
        "id": "1567567574005190746",
        "name": "flandre_joy",
        "animated": false
    },
    {
        "id": "1567567581190033520",
        "name": "flandre_happy",
        "animated": false
    },
    {
        "id": "1567567588412887243",
        "name": "flandre_expressionless",
        "animated": false
    },
    {
        "id": "1567567594842759308",
        "name": "kermitspaz",
        "animated": true
    },
    {
        "id": "1567567601263976579",
        "name": "weewoo",
        "animated": true
    },
    {
        "id": "1567567634780790836",
        "name": "ahegao2",
        "animated": false
    },
    {
        "id": "1567567642943037582",
        "name": "superfastspin",
        "animated": true
    },
    {
        "id": "1567567649939128390",
        "name": "eyesshaking",
        "animated": true
    },
    {
        "id": "1567567656934965298",
        "name": "pikathink",
        "animated": false
    },
    {
        "id": "1567567665638277131",
        "name": "lmao",
        "animated": false
    },
    {
        "id": "1567567672437112863",
        "name": "colorfuldino",
        "animated": true
    },
    {
        "id": "1567567679001337939",
        "name": "nut_nut_nut_nut",
        "animated": false
    },
    {
        "id": "1567567686597091438",
        "name": "hitting_a_yeet",
        "animated": false
    },
    {
        "id": "1567567692880150569",
        "name": "pusheensleeping",
        "animated": true
    },
    {
        "id": "1567567699767459860",
        "name": "scar",
        "animated": false
    },
    {
        "id": "1567567706205454427",
        "name": "notsofast",
        "animated": true
    },
    {
        "id": "1567567712367026240",
        "name": "reeee",
        "animated": true
    },
    {
        "id": "1567567718733840464",
        "name": "002",
        "animated": false
    },
    {
        "id": "1567567725121769472",
        "name": "rainbowdumb",
        "animated": false
    },
    {
        "id": "1567567732273053748",
        "name": "boi",
        "animated": false
    },
    {
        "id": "1567567741131563008",
        "name": "roflmaook",
        "animated": false
    },
    {
        "id": "1567567747787792515",
        "name": "themadman",
        "animated": false
    },
    {
        "id": "1567567755677274173",
        "name": "seija_yes",
        "animated": false
    },
    {
        "id": "1567567763747377162",
        "name": "logan_paul_suicide_victim",
        "animated": false
    },
    {
        "id": "1567567770525241404",
        "name": "monkagun",
        "animated": false
    },
    {
        "id": "1567567777336926389",
        "name": "clapping",
        "animated": true
    },
    {
        "id": "1567567785851355136",
        "name": "temptong",
        "animated": false
    },
    {
        "id": "1567567792297738461",
        "name": "youdo",
        "animated": false
    },
    {
        "id": "1567567799092514866",
        "name": "ohrlynow",
        "animated": false
    },
    {
        "id": "1567567806638194698",
        "name": "patrickgasp",
        "animated": true
    },
    {
        "id": "1567567813194031246",
        "name": "ablobsadpats",
        "animated": true
    },
    {
        "id": "1567567829119799377",
        "name": "ablobaww1",
        "animated": true
    },
    {
        "id": "1567567835683618928",
        "name": "makiblush",
        "animated": false
    },
    {
        "id": "1567567841971151019",
        "name": "wut1",
        "animated": false
    },
    {
        "id": "1567567848539422751",
        "name": "wut2",
        "animated": false
    },
    {
        "id": "1567567855468150944",
        "name": "angrycry",
        "animated": false
    },
    {
        "id": "1567567862355206154",
        "name": "lennythink",
        "animated": false
    },
    {
        "id": "1567567869535850607",
        "name": "kannano",
        "animated": false
    },
    {
        "id": "1567567876162982131",
        "name": "kannasleep",
        "animated": false
    },
    {
        "id": "1567567883129852024",
        "name": "monkachrist",
        "animated": false
    },
    {
        "id": "1567567889643610233",
        "name": "kageroulaugh",
        "animated": false
    },
    {
        "id": "1567567895683272721",
        "name": "ani100fixed",
        "animated": true
    },
    {
        "id": "1567567903283351602",
        "name": "ultrathinkfixed",
        "animated": true
    },
    {
        "id": "1567567909759225896",
        "name": "conceitedreaction",
        "animated": false
    },
    {
        "id": "1567567915929182340",
        "name": "saltyy",
        "animated": false
    },
    {
        "id": "1567567922149200024",
        "name": "compaxd",
        "animated": false
    },
    {
        "id": "1567567930562973926",
        "name": "kannasuicide",
        "animated": false
    },
    {
        "id": "1567567937056014377",
        "name": "hanakolewd",
        "animated": false
    },
    {
        "id": "1567567943565443122",
        "name": "miningfordiamonds",
        "animated": false
    },
    {
        "id": "1567567949781270699",
        "name": "kyusleepy",
        "animated": false
    },
    {
        "id": "1567567956123328643",
        "name": "smug_wuzetian",
        "animated": false
    },
    {
        "id": "1567567962804588555",
        "name": "pepehappy",
        "animated": false
    },
    {
        "id": "1567567969238650971",
        "name": "blobuwu",
        "animated": false
    },
    {
        "id": "1567567976314699876",
        "name": "plankton_yes",
        "animated": true
    },
    {
        "id": "1567567983197294623",
        "name": "kaoswtf",
        "animated": false
    },
    {
        "id": "1567567990445047831",
        "name": "bootyshake",
        "animated": true
    },
    {
        "id": "1567567997374038016",
        "name": "catice",
        "animated": false
    },
    {
        "id": "1567568003833274559",
        "name": "pikasleep",
        "animated": false
    },
    {
        "id": "1567568010817052763",
        "name": "smug_trap",
        "animated": false
    },
    {
        "id": "1567568017607626812",
        "name": "nephug",
        "animated": false
    },
    {
        "id": "1567568024221913258",
        "name": "puwu",
        "animated": false
    },
    {
        "id": "1567568030626480230",
        "name": "nadeshikoyes",
        "animated": false
    },
    {
        "id": "1567568036997628089",
        "name": "facepalmz",
        "animated": true
    },
    {
        "id": "1567568044912545802",
        "name": "mashaquestion",
        "animated": false
    },
    {
        "id": "1567568051220516945",
        "name": "mashakiss",
        "animated": false
    },
    {
        "id": "1567568059978354718",
        "name": "mashahello",
        "animated": false
    },
    {
        "id": "1567568068886929478",
        "name": "rainbowpuke",
        "animated": true
    },
    {
        "id": "1567568076113711224",
        "name": "prideparrot",
        "animated": true
    },
    {
        "id": "1567568084674285579",
        "name": "confused_dog",
        "animated": true
    },
    {
        "id": "1567568091787956354",
        "name": "rrrrrrrrrreeeeeeeeeeeeeeeee",
        "animated": false
    },
    {
        "id": "1567568098276548638",
        "name": "slowbrodumb",
        "animated": false
    },
    {
        "id": "1567568104614273166",
        "name": "sadneko",
        "animated": false
    },
    {
        "id": "1567568111576809502",
        "name": "d12",
        "animated": false
    },
    {
        "id": "1567568118048489714",
        "name": "mixedfeelings",
        "animated": false
    },
    {
        "id": "1567568124394344539",
        "name": "kaerithumbsup",
        "animated": false
    }
];

const EMOJILER = {};

// 1. Tüm ham emojileri nesne olarak yükle
for (const item of HAM_EMOJILER) {
    EMOJILER[item.name] = new EmojiNesnesi(item.id, item.name, item.animated);
}

// 2. Anlamlı Kısayollar (Semantic Aliases)

// === EKONOMİ & KRİPTO ===
EMOJILER.cuzdan = EMOJILER['6765_wallet'] || '👛';
EMOJILER.para = EMOJILER['7868_usdt'] || '🪙';
EMOJILER.usdt = EMOJILER['7868_usdt'] || '🪙';
EMOJILER.elmas = EMOJILER['96597_msp_diamond'] || '💎';
EMOJILER.starcoin = EMOJILER['77959_msp_starcoin'] || '⭐';
EMOJILER.solana = EMOJILER['65771_solana'] || EMOJILER['7187_solana'] || '🪙';
EMOJILER.pi_coin = EMOJILER['19727_pi_coin'] || '🪙';
EMOJILER.vbucks = EMOJILER['11382_vbucks'] || '🪙';
EMOJILER.minecoins = EMOJILER['89310_minecoins'] || '🪙';
EMOJILER.litecoin = EMOJILER['5455_litecoin'] || '🪙';
EMOJILER.xrp = EMOJILER['9660_xrp'] || EMOJILER['9643_xrp'] || '🪙';
EMOJILER.polkadot = EMOJILER['7744_polkadot'] || '🪙';
EMOJILER.stripe = EMOJILER['3180_stripe'] || '💳';
EMOJILER.kart = EMOJILER['3180_stripe'] || '💳';
EMOJILER.lucent = EMOJILER['32558_lucent'] || '✨';
EMOJILER.pixelsz = EMOJILER['56201_pixelsz'] || '👾';

// === TİCKET (DESTEK & BİLET) SİSTEMİ ===
EMOJILER.ticket = EMOJILER.ticket_create || '🎫';
EMOJILER.ticket_ac = EMOJILER.ticket_create || '🎫';
EMOJILER.ticket_destek = EMOJILER.ticket_support || '🛡️';
EMOJILER.ticket_arsiv = EMOJILER.ticket_archive || '📁';
EMOJILER.ticket_kart = EMOJILER.ticket_card || '🗂️';
EMOJILER.ticket_kapat = EMOJILER.ticket_close || '🗑️';
EMOJILER.ticket_vip = EMOJILER.ticket_vip || '🎟️';

// === RULET, CASİNO & KUMAR SİSTEMİ ===
EMOJILER.rulet_cark = EMOJILER.roulette_wheel || '🎡';
EMOJILER.blackjack = EMOJILER.blackjack_cards || '🃏';
EMOJILER.zar_hareketli = EMOJILER.dice_animated || '🎲';
EMOJILER.zar_3d = EMOJILER.dice_3d || '🎲';
EMOJILER.zar = EMOJILER.dice_animated || EMOJILER.dice_3d || '🎲';
EMOJILER.jackpot = EMOJILER.slot_jackpot || '🎰';
EMOJILER.joker = EMOJILER.joker_wild || '🃏';
EMOJILER.chip_kirmizi = EMOJILER.chip_kirmizi || '🔴';
EMOJILER.chip_siyah = EMOJILER.chip_siyah || '⚫';
EMOJILER.chip_yesil = EMOJILER.chip_yesil || '🟢';
EMOJILER.chip_mavi = EMOJILER.chip_mavi || '🔵';
EMOJILER.chip_altin = EMOJILER.chip_altin || '🟡';

// === GÜVENLİK & MODERASYON (RAIDSHIELD & YARGI) ===
EMOJILER.yargi = EMOJILER.gavel_ban || EMOJILER.gavel_3d || '🔨';
EMOJILER.ban_tokmak = EMOJILER.gavel_ban || EMOJILER.gavel_3d || '🔨';
EMOJILER.kilit_kapali = new EmojiNesnesi('1575732913314734183', 'yukiora_lock', false);
EMOJILER.kilit_acik = new EmojiNesnesi('1575732921057288324', 'yukiora_unlock', false);
EMOJILER.guvenli_kalkan = new EmojiNesnesi('1575732963046334526', 'yukiora_shield', false);
EMOJILER.alarm = EMOJILER.siren_alarm || EMOJILER.siren_3d || '🚨';

// === YUKİORA 3D DEVELOPER PORTAL UYGULAMA EMOJİLERİ (LOGLAR & ÖZEL ODA) ===
EMOJILER.log_chat = new EmojiNesnesi('1575732840912658554', 'yukiora_chat', false);
EMOJILER.log_duzenle = new EmojiNesnesi('1575732848206549073', 'yukiora_edit', false);
EMOJILER.log_sil = new EmojiNesnesi('1575732855433076756', 'yukiora_trash', false);
EMOJILER.log_kanal = new EmojiNesnesi('1575732862576099358', 'yukiora_pin', false);
EMOJILER.log_yanit = new EmojiNesnesi('1575732869719007283', 'yukiora_reply', false);
EMOJILER.log_eklenti = new EmojiNesnesi('1575732876979470477', 'yukiora_paperclip', false);
EMOJILER.log_tepki = new EmojiNesnesi('1575732885686714389', 'yukiora_star', false);
EMOJILER.log_etiket = new EmojiNesnesi('1575732892728950876', 'yukiora_tag', false);
EMOJILER.log_yazan = new EmojiNesnesi('1575732899678920795', 'yukiora_user', false);

EMOJILER.ses_kulaklik3d = new EmojiNesnesi('1575732906649985094', 'yukiora_headphone', false);
EMOJILER.kilit_kapali3d = new EmojiNesnesi('1575732913314734183', 'yukiora_lock', false);
EMOJILER.kilit_acik3d = new EmojiNesnesi('1575732921057288324', 'yukiora_unlock', false);
EMOJILER.hayalet3d = new EmojiNesnesi('1575732928216961044', 'yukiora_ghost', false);
EMOJILER.uyeler3d = new EmojiNesnesi('1575732935238353069', 'yukiora_members', false);
EMOJILER.hafiza_disk3d = new EmojiNesnesi('1575732942515208263', 'yukiora_disk', false);
EMOJILER.kapi_zili3d = new EmojiNesnesi('1575732949452718080', 'yukiora_bell', false);
EMOJILER.tac3d = new EmojiNesnesi('1575732956394164366', 'yukiora_crown', false);
EMOJILER.kalkan3d = new EmojiNesnesi('1575732963046334526', 'yukiora_shield', false);
EMOJILER.kapi3d = new EmojiNesnesi('1575732970789150881', 'yukiora_door', false);

// === MADENCİLİK, BALIKÇILIK & MESLEKLER ===
EMOJILER.kazma = EMOJILER.maden_kazma || '⛏️';
EMOJILER.yakut = EMOJILER.maden_yakut || EMOJILER.elmas || '💎';
EMOJILER.olta = EMOJILER.balik_olta || '🎣';
EMOJILER.balik = EMOJILER.balik_av || '🐟';
EMOJILER.para_torbasi = EMOJILER.ekonomi_para_torbasi || '💰';
EMOJILER.altin = EMOJILER.ekonomi_altin_para || '🪙';
EMOJILER.duello = EMOJILER.duello_kilic || '⚔️';

// === SOSYAL & PROFİL & SES ===
EMOJILER.yuzuk = EMOJILER.sosyal_yuzuk || '💍';
EMOJILER.pasta = EMOJILER.sosyal_pasta || '🎂';
EMOJILER.kulaklik = EMOJILER.ses_kulaklik || '🎧';

// === MENÜLER, GRAFİKLER & ÖZEL İKONLAR ===
EMOJILER.cark = EMOJILER.ayar_cark || '⚙️';
EMOJILER.ayarlar = EMOJILER.ayar_cark || '⚙️';
EMOJILER.kutu = EMOJILER.paket_kutu || '📦';
EMOJILER.paket = EMOJILER.paket_kutu || '📦';
EMOJILER.buyutec = EMOJILER.arama_buyutec || '🔍';
EMOJILER.ara = EMOJILER.arama_buyutec || '🔍';
EMOJILER.kupa = EMOJILER.kupa_altin || '🏆';
EMOJILER.liderlik = EMOJILER.kupa_altin || '🏆';
EMOJILER.hediye = EMOJILER.hediye_kutu || '🎁';
EMOJILER.cekilis = EMOJILER.hediye_kutu || '🎁';
EMOJILER.bomba = EMOJILER.bomba_patlama || '💣';
EMOJILER.banka = EMOJILER.banka_kasa || '🏦';
EMOJILER.grafik_up = EMOJILER.grafik_artis || '📈';
EMOJILER.grafik_down = EMOJILER.grafik_dusus || '📉';
EMOJILER.parilti = EMOJILER.parilti_yildiz || EMOJILER.lucent || '✨';
EMOJILER.kirik_kalp = EMOJILER.kalp_kirik_3d || '💔';
EMOJILER.uyeler = EMOJILER.kullanici_profil_3d || '👥';
EMOJILER.market = EMOJILER.market_sepeti || '🛒';


// === SLOT OYUNU SEMBOLLERİ ===
EMOJILER.slot1 = EMOJILER['31890_slotsitem1'] || '🍒';
EMOJILER.slot2 = EMOJILER['755872_slotsitem2'] || '🍋';
EMOJILER.slot3 = EMOJILER['835738_slotsitem3'] || '🍇';
EMOJILER.slot4 = EMOJILER['466211_slotsitem4'] || '🍉';
EMOJILER.slot5 = EMOJILER['797871_slotsitem5'] || '🔔';

// === IŞILDAYAN DAMLAYAN TAÇLAR (CROWNS) ===
EMOJILER.tac_teal = EMOJILER.tealdrippingglowingcrown || '👑';
EMOJILER.tac1 = EMOJILER.tealdrippingglowingcrown || '👑';
EMOJILER.tac_mor = EMOJILER.purpledrippingglowingcrown || '👑';
EMOJILER.tac2 = EMOJILER.purpledrippingglowingcrown || '👑';
EMOJILER.tac_pembe = EMOJILER.pinkdrippingglowingcrown || '👑';
EMOJILER.tac3 = EMOJILER.pinkdrippingglowingcrown || '👑';
EMOJILER.tac_neon = EMOJILER.whitedrippingneonglowingcrown || '👑';
EMOJILER.tac_turuncu = EMOJILER.orangeneoncrown || '👑';
EMOJILER.tac_kirmizi = EMOJILER.reddrippingglowingcrown || '👑';
EMOJILER.tac_cyan = EMOJILER.cyandrippingglowingcrown || '👑';
EMOJILER.tac_mavi = EMOJILER.bluedrippingglowingcrown || '👑';
EMOJILER.tac_acikmavi = EMOJILER.lightbluedrippingglowingcrown || '👑';
EMOJILER.tac_lila = EMOJILER.lilacdrippingglowingcrown || '👑';
EMOJILER.tac_lime = EMOJILER.limegreendrippingglowingcrown || '👑';
EMOJILER.tac_krem = EMOJILER.orangecreamdrippingglowingcrown || '👑';
EMOJILER.tac_beyaz = EMOJILER.beyaztac || '👑';
EMOJILER.tac_sari = EMOJILER.saritac || '👑';

// === RUBY TAÇ KALPLER & KALPLER ===
EMOJILER.kalp_mor = EMOJILER.purplerubycrownheart || '💜';
EMOJILER.kalp_pembe = EMOJILER.pinkrubycrownheart || '💖';
EMOJILER.kalp_kirmizi = EMOJILER.redrubycrownheart || '❤️';
EMOJILER.kalp_mavi = EMOJILER.bluerubycrownheart || '💙';
EMOJILER.kalp_beyaz = EMOJILER.whiterubycrownheart || '🤍';
EMOJILER.kalp_yesil = EMOJILER.greenrubycrownheart || '💚';
EMOJILER.kalp_acikmavi = EMOJILER.lightbluerubycrownheart || '🩵';
EMOJILER.kalp_turuncu = EMOJILER.orangerubycrownheart || '🧡';
EMOJILER.kalp_sari = EMOJILER.yellowrubycrownheart || '💛';
EMOJILER.kalp_siyah_ruby = EMOJILER.blackrubycrownheart || '🖤';
EMOJILER.kalp_siyah = EMOJILER.siyahkalp1 || EMOJILER.blackrubycrownheart || '🖤';
EMOJILER.kalp_pixel = EMOJILER.blinkingpixelheart || '💖';
EMOJILER.kalp_iksir = EMOJILER.heartpotion || '🧪';
EMOJILER.kalp_fiyonk = EMOJILER.heartribbon || '🎀';
EMOJILER.kalp_tac = EMOJILER.pinkheartcrown || '👑';
EMOJILER.kalp_zipla = EMOJILER.pinkheartbounce || '💓';
EMOJILER.kalp_cak = EMOJILER.pinkheartflash || '✨';
EMOJILER.kalp_rol = EMOJILER.rolepinkheart || '💗';

// === ROZETLER & GELİŞTİRİCİ İKONLARI ===
EMOJILER.dev_mavi = EMOJILER.developer_blue_shiny || '🛠️';
EMOJILER.dev_nane = EMOJILER.developer_mint_shiny || '🛠️';
EMOJILER.dev_ruby = EMOJILER.developer_ruby_shiny || '🛠️';
EMOJILER.owner_holographic = EMOJILER.holographicownerroleicon || '👑';
EMOJILER.role_holographic = EMOJILER.holographicroleicon || '✨';
EMOJILER.dev = EMOJILER['903705discorddev'] || EMOJILER.developer_blue_shiny || '🛠️';
EMOJILER.admin = EMOJILER['476098administrator'] || '🛡️';
EMOJILER.yonetici = EMOJILER.role_manager || '⚙️';
EMOJILER.mod = EMOJILER.role_mod || '🛡️';
EMOJILER.booster = EMOJILER.role_server_booster || '🚀';
EMOJILER.booster_animasyon = EMOJILER.Animated_boostroles || '🚀';
EMOJILER.kurallar = EMOJILER.rules || '📜';
EMOJILER.verified_app = EMOJILER.verified_app_1 || '✅';
EMOJILER.verified_bot = EMOJILER.verified_bot_1 || '🤖';

// === ANİMASYONLU OKLAR (ARROWS) ===
EMOJILER.ok_mavi = EMOJILER.animated_arrow_blue || '➡️';
EMOJILER.ok_acikmavi = EMOJILER.animated_arrow_bluelite || '➡️';
EMOJILER.ok_yesil = EMOJILER.animated_arrow_green || '➡️';
EMOJILER.ok_turuncu = EMOJILER.animated_arrow_orange || '➡️';
EMOJILER.ok_pembe = EMOJILER.animated_arrow_pink || '➡️';
EMOJILER.ok_pembe2 = EMOJILER.animated_arrow_pink2 || '➡️';
EMOJILER.ok_mor = EMOJILER.animated_arrow_purple || '➡️';
EMOJILER.ok_kirmizi = EMOJILER.animated_arrow_red || '➡️';
EMOJILER.ok_beyaz = EMOJILER.animated_arrow_white || '➡️';
EMOJILER.ok_sari = EMOJILER.animated_arrow_yellow || '➡️';
EMOJILER.sag_ok = EMOJILER['3770_this_animated_right'] || EMOJILER.animated_arrow_blue || '➡️';
EMOJILER.sol_ok = EMOJILER['2665_this_animated_left'] || '⬅️';

// === TEMEL SİSTEM DURUMLARI ===
EMOJILER.onay = EMOJILER.yes_yes || EMOJILER.checkmark || '✅';
EMOJILER.ret = EMOJILER.Cross_Animated || '❌';
EMOJILER.hata = EMOJILER.Cross_Animated || '❌';
EMOJILER.yukleniyor = EMOJILER.Animated_Loading_3 || '⏳';
EMOJILER.kum_saati = EMOJILER.Animated_Loading_3 || EMOJILER['8965_loading'] || '⏳';
EMOJILER.uyari = EMOJILER.exclamation_animated || '⚠️';
EMOJILER.kirmizi_unlem = EMOJILER.animated_red_excl || '❗';
EMOJILER.duyuru = EMOJILER.animated_announcements || '📢';
EMOJILER.bagirma = EMOJILER.animated_shout || '📢';
EMOJILER.el_salla = EMOJILER.wave_animated || '👋';
EMOJILER.ates = EMOJILER.ates_fire || EMOJILER.ates1 || '🔥';
EMOJILER.mavi_ates = EMOJILER.AnimatedBlueFire || '🔥';
EMOJILER.pin = EMOJILER.pin || '📌';
EMOJILER.kalkan = EMOJILER.shield || '🛡️';
EMOJILER.tik = EMOJILER.checkmark || '✅';
EMOJILER.nokta_siyah = EMOJILER['348867glowingdotblack'] || '▪️';
EMOJILER.nokta_beyaz = EMOJILER['205667glowingdotwhite'] || '▫️';
EMOJILER.kalp = EMOJILER.kalp_heart || EMOJILER.kalp_red_heart || '💖';
EMOJILER.kelebek = EMOJILER.kelebek_magicalbutterfly || '🦋';
EMOJILER.dans = EMOJILER.dans_sparklystarflowerdance || '💃';
EMOJILER.kuru_kafa = EMOJILER.skull_lightblueskullbow || '💀';

// === SİSTEM & GENEL EMOJİLER (TÜM SİSTEMLER İÇİN EKSİKSİZ ALIASLAR) ===
EMOJILER.siren = EMOJILER.siren_alarm || EMOJILER.siren_3d || '🚨';
EMOJILER.bilet = EMOJILER.ticket_create || '🎫';
EMOJILER.konfeti = EMOJILER.nomparty || EMOJILER.partyblob || '🎉';
EMOJILER.simsek = EMOJILER.lightning || EMOJILER.ates_fire || '⚡';
EMOJILER.yildiz = EMOJILER.parilti_yildiz || EMOJILER.rank_yildiz || EMOJILER.shinystar || '⭐';
EMOJILER.cop = EMOJILER.deletethis || EMOJILER.ticket_close || '🗑️';
EMOJILER.cikis = EMOJILER.animated_arrow_red || '🚪';
EMOJILER.aktif = EMOJILER.chip_yesil || EMOJILER.yes_yes || '🟢';
EMOJILER.kapali = EMOJILER.chip_kirmizi || EMOJILER.Cross_Animated || '🔴';
EMOJILER.guvenlik = EMOJILER.log_guvenlik || EMOJILER.shield_secure || EMOJILER.shield || '🛡️';
EMOJILER.giris = EMOJILER.log_giris || EMOJILER.animated_arrow_green || '📥';
EMOJILER.sans = EMOJILER.sans_yonca || EMOJILER.roulette_wheel || '🍀';
EMOJILER.dogrulama = EMOJILER.yes_yes || EMOJILER.verified_bot_1 || '✅';
EMOJILER.captcha = EMOJILER.verified_app_1 || EMOJILER.rules || '🤖';
EMOJILER.kazikazan = EMOJILER.slot_jackpot || EMOJILER['96597_msp_diamond'] || '🎟️';
EMOJILER.diamond = EMOJILER['96597_msp_diamond'] || EMOJILER.miningfordiamonds || '💎';
EMOJILER.rulet = EMOJILER.roulette_wheel || '🎡';
EMOJILER.slot = EMOJILER.slot_jackpot || EMOJILER['31890_slotsitem1'] || '🎰';
EMOJILER.yesil_nokta = EMOJILER.chip_yesil || '🟢';
EMOJILER.kirmizi_nokta = EMOJILER.chip_kirmizi || '🔴';
EMOJILER.hedef = EMOJILER.animated_red_excl || '🎯';
EMOJILER.unlem = EMOJILER.animated_red_excl || EMOJILER.exclamation_animated || '⚠️';
EMOJILER.klasor = EMOJILER.ticket_archive || '📁';
EMOJILER.mesaj = EMOJILER.log_mesaj || '💬';
EMOJILER.ceza = EMOJILER.gavel_ban || EMOJILER.Cross_Animated || '⚖️';
EMOJILER.bilgi = EMOJILER.arama_buyutec || 'ℹ️';
EMOJILER.saat = EMOJILER.sans_kumsaati || EMOJILER.Animated_Loading_3 || '⏰';
EMOJILER.parti = EMOJILER.nomparty || EMOJILER.partyblob || '🎉';
EMOJILER.sonsuzluk = EMOJILER.sans_sonsuzluk || '♾️';
EMOJILER.sure = EMOJILER.sans_kumsaati || EMOJILER.Animated_Loading_3 || '⏱️';
EMOJILER.ampul = EMOJILER.ampul_fikir || '💡';
EMOJILER.chat = EMOJILER.log_mesaj || '💬';
EMOJILER.ses = EMOJILER.log_ses || EMOJILER.ses_kulaklik || '🔊';
EMOJILER.developer = EMOJILER.developer_blue_shiny || EMOJILER['903705discorddev'] || '🛠️';
EMOJILER.mavi_kalp = EMOJILER.bluerubycrownheart || '💙';
EMOJILER.rozet_uyeler = EMOJILER.kullanici_profil_3d || EMOJILER.role_manager || '👥';
EMOJILER.yesil_onay = EMOJILER.yes_yes || EMOJILER.checkmark || '✅';
EMOJILER.mavi_nokta = EMOJILER.chip_mavi || '🔵';
EMOJILER.nokta_mor = EMOJILER.chip_mavi || '🟣';
EMOJILER.alev = EMOJILER.ates_fire || EMOJILER.AnimatedBlueFire || '🔥';
EMOJILER.nokta_mavi = EMOJILER.chip_mavi || '🔵';
EMOJILER.ok_sag = EMOJILER['3770_this_animated_right'] || EMOJILER.animated_arrow_blue || '➡️';
EMOJILER.maden = EMOJILER.maden_kazma || '⛏️';
EMOJILER.canta = EMOJILER.canta_sirt || EMOJILER.paket_kutu || '🎒';
EMOJILER.tac_yesil = EMOJILER.greenrubycrownheart || EMOJILER.limegreendrippingglowingcrown || '👑';
EMOJILER.radyo = EMOJILER.pinkmusicplayer || EMOJILER.music || '📻';
EMOJILER.tac = EMOJILER.beyaztac || EMOJILER.saritac || '👑';
EMOJILER.muzik = EMOJILER.music || EMOJILER.pinkmusicplayer || '🎵';
EMOJILER.grafik = EMOJILER.grafik_artis || '📊';
EMOJILER.afk = EMOJILER.kyusleepy || EMOJILER.pikasleep || '💤';
EMOJILER.uyku = EMOJILER.kyusleepy || EMOJILER.kannasleep || '💤';
EMOJILER.cicek = EMOJILER.rolesunflower || EMOJILER.pinkgirlyflower || '🌸';
EMOJILER.oyun = EMOJILER.pepegamer || '🎮';
EMOJILER.nokta_cyan = EMOJILER.chip_mavi || '🔹';
EMOJILER.hosgeldin = EMOJILER.wave_animated || '👋';
EMOJILER.zil = EMOJILER.animated_announcements || '🔔';
EMOJILER.yildiz_mor = EMOJILER.parilti_yildiz || '⭐';
EMOJILER.tac_gold = EMOJILER.saritac || '👑';
EMOJILER.sihirbaz = EMOJILER.kurulum_sihirbaz || '🧙';
EMOJILER.kurulum = EMOJILER.kurulum_sihirbaz || EMOJILER.kurulum_ayar || '⚙️';
EMOJILER.bot = EMOJILER.verified_bot_1 || EMOJILER.bot_1 || '🤖';
EMOJILER.anahtar = EMOJILER.skull_lock || '🔑';
EMOJILER.hesap = EMOJILER.arama_buyutec || '🧮';
EMOJILER.kitap = EMOJILER.kalp_booklove || '📖';
EMOJILER.kilit = EMOJILER.channel_lock || '🔒';
EMOJILER.mermi = EMOJILER.bomba_patlama || '💥';
EMOJILER.goz = EMOJILER.awweyes || '👁️';
EMOJILER.hayalet = EMOJILER.ghostbooooo || '👻';
EMOJILER.seviye = EMOJILER.parilti_yildiz || '🎖️';
EMOJILER.lvl5 = EMOJILER.parilti_yildiz || '🎖️';
EMOJILER.lvl10 = EMOJILER.parilti_yildiz || '🎖️';
EMOJILER.lvl15 = EMOJILER.parilti_yildiz || '🎖️';
EMOJILER.lvl20 = EMOJILER.parilti_yildiz || '🎖️';
EMOJILER.lvl25 = EMOJILER.parilti_yildiz || '🎖️';
EMOJILER.lvl30 = EMOJILER.parilti_yildiz || '🎖️';
EMOJILER.lvl40 = EMOJILER.parilti_yildiz || '🎖️';
EMOJILER.lvl50 = EMOJILER.parilti_yildiz || '🎖️';
EMOJILER.lvl60 = EMOJILER.parilti_yildiz || '🎖️';
EMOJILER.bildirim = EMOJILER.animated_announcements || '🔔';
EMOJILER.botUye = EMOJILER.verified_bot_1 || '🤖';
EMOJILER.ozel = EMOJILER.parilti_yildiz || '✨';
EMOJILER.ustDuzey = EMOJILER.saritac || '👑';
EMOJILER.yoneticiEkibi = EMOJILER.role_manager || '🛡️';
EMOJILER.yonetimKadrosu = EMOJILER.role_manager || '🛡️';
EMOJILER.yetkiliEkibi = EMOJILER.role_mod || '🛡️';
EMOJILER.ustYetkili = EMOJILER.saritac || '👑';
EMOJILER.altYetkili = EMOJILER.role_mod || '🛡️';
EMOJILER.yetkiliTurleri = EMOJILER.kullanici_profil_3d || '👥';
EMOJILER.megafon = EMOJILER.animated_announcements || '📢';
EMOJILER.cekic = EMOJILER.blobbanhammer || EMOJILER.gavel_ban || '🔨';
EMOJILER.sinirsiz = EMOJILER.sans_sonsuzluk || '♾️';
EMOJILER.yonca = EMOJILER.sans_yonca || '🍀';
EMOJILER.link = EMOJILER.arama_buyutec || '🔗';

// Sayı emojileri fonksiyonu (1-10)
EMOJILER.sayi = function(numara) {
    const sayiHaritasi = {
        1: EMOJILER.a_number_1,
        2: EMOJILER.a_number_2,
        3: EMOJILER.a_number_3,
        4: EMOJILER.a_number_4,
        5: EMOJILER.emote_number_5,
        6: EMOJILER.a_number_6,
        7: EMOJILER.a_number_7,
        8: EMOJILER.w_number_8,
        9: EMOJILER.a_number_9,
        10: EMOJILER.a_number_10
    };
    return sayiHaritasi[numara] || String(numara);
};

const { emojiRegistry } = require('./emoji/emojiRegistry.js');
const emojiService = require('./emoji/emojiService.js');
const { renderProgressBar } = require('./emoji/progressBarEngine.js');

// Merkezi Emoji Registry'deki tüm kayıtlı (mevcut + yeni 2000 kapasiteli) emojileri belleğe yükle
try {
    for (const regEntry of emojiRegistry.getAll()) {
        if (regEntry && regEntry.id && regEntry.name && regEntry.active !== false) {
            const nesne = new EmojiNesnesi(regEntry.id, regEntry.name, Boolean(regEntry.animated));
            EMOJILER[regEntry.name] = nesne;
            if (regEntry.semanticKey) {
                EMOJILER[regEntry.semanticKey] = nesne;
            }
        }
    }
} catch {}

// Semantik Kısa Adlar & Sosyal/Güvenlik/Teknik Zenginleştirilmiş Alias Köprüleri
const SEMANTIC_BRIDGE = [
    ['yukiora_logo', 'brand.yukiora'],
    ['yukiora_anim', 'brand.yukiora_animated'],
    ['yukiora_ice', 'brand.yukiora_ice'],
    ['guvenlik_tarama', 'security.scan'],
    ['acil_kilit', 'security.lock'],
    ['kilit_acik', 'security.unlock'],
    ['sosyal_opus', 'social.kiss'],
    ['sosyal_saril', 'social.hug'],
    ['sosyal_tokat', 'social.slap'],
    ['sosyal_oksa', 'social.pat'],
    ['sosyal_oldur', 'social.kill'],
    ['sosyal_isir', 'social.bite'],
    ['sosyal_cuddle', 'social.cuddle'],
    ['sosyal_yumruk', 'social.punch'],
    ['sosyal_dans', 'social.dance'],
    ['sosyal_agla', 'social.cry'],
    ['sosyal_gul', 'social.laugh'],
    ['yilbasi_kar', 'seasonal.snowflake'],
    ['yilbasi_agac', 'seasonal.christmas_tree'],
    ['yilbasi_kardan', 'seasonal.snowman'],
    ['yilbasi_hediye', 'community.gift'],
    ['tech_cpu', 'tech.cpu'],
    ['tech_ram', 'tech.ram'],
    ['tech_db', 'tech.database'],
    ['tech_server', 'tech.server'],
    ['tech_terminal', 'tech.terminal'],
    ['tech_bug', 'tech.bug'],
    ['kayit_basarili', 'registration.success'],
    ['kayit_beklemede', 'registration.pending'],
    ['oneri_fikir', 'support.suggestion'],
    ['oneri_evet', 'support.upvote'],
    ['oneri_hayir', 'support.downvote'],
    ['destek_bilet', 'support.ticket']
];

for (const [aliasName, semKey] of SEMANTIC_BRIDGE) {
    const resolved = emojiService.getEmoji(semKey);
    if (resolved && resolved.id) {
        EMOJILER[aliasName] = new EmojiNesnesi(resolved.id, resolved.name, resolved.animated);
    }
}

/**
 * Developer Portal progress bar emojileriyle kesintisiz grafiksel veya animasyonlu bar döndürür.
 * Çok temalı (purple, ice, emerald, gold, crimson, pink) destekler; eksikse zarif Unicode fallback yapar.
 * @param {number} oran 0.0 ile 1.0 arası ilerleme oranı
 * @param {number} parcaSayisi Toplam parça sayısı (varsayılan: 10)
 * @param {string} tema Renk teması (purple, ice, emerald, gold, crimson, pink)
 * @returns {string}
 */
EMOJILER.bar = function(oran = 0, parcaSayisi = 10, tema = 'purple') {
    const segs = Math.max(3, Number(parcaSayisi) || 10);
    const barResult = renderProgressBar(oran, { segments: segs, theme: tema });
    if (barResult && barResult.includes('<')) return barResult;

    const r = Math.min(1, Math.max(0, Number(oran) || 0));
    const dolu = Math.min(segs, Math.max(0, Math.round(r * segs)));
    const barVar = EMOJILER.bar_sol_dolu &&
                   EMOJILER.bar_sol_bos &&
                   EMOJILER.bar_orta_dolu &&
                   EMOJILER.bar_orta_bos &&
                   EMOJILER.bar_sag_dolu &&
                   EMOJILER.bar_sag_bos;

    if (barVar) {
        let sonuc = '';
        for (let i = 0; i < segs; i++) {
            if (i === 0) sonuc += (i < dolu ? EMOJILER.bar_sol_dolu.tag : EMOJILER.bar_sol_bos.tag);
            else if (i === segs - 1) sonuc += (i < dolu ? EMOJILER.bar_sag_dolu.tag : EMOJILER.bar_sag_bos.tag);
            else sonuc += (i < dolu ? EMOJILER.bar_orta_dolu.tag : EMOJILER.bar_orta_bos.tag);
        }
        return sonuc;
    }

    return barResult || ('▰'.repeat(dolu) + '▱'.repeat(segs - dolu));
};

/**
 * Belleğe tek bir emoji ekler veya günceller
 */
function emojiKaydet(name, id, animated) {
    const nesne = new EmojiNesnesi(id, name, animated);
    EMOJILER[name] = nesne;
    return nesne;
}

/**
 * Bellekten emoji siler
 */
function emojiSil(name) {
    delete EMOJILER[name];
}

/**
 * Buton ve menüler için Discord API standart emoji nesnesi üretir (merkezi emojiService destekli)
 */
function btnEmoji(e) {
    if (!e) return undefined;
    if (typeof e === 'object') {
        if (e.id) return { id: String(e.id), animated: Boolean(e.animated) };
        if (e.name && /^\d{17,20}$/.test(String(e.id || ''))) return { id: String(e.id), animated: Boolean(e.animated) };
        if (e.tag) {
            const m = String(e.tag).match(/<(a?):[^:]+:(\d{17,20})>/);
            if (m) return { id: m[2], animated: m[1] === 'a' };
            return e.tag;
        }
        if (e.name) return { name: e.name, animated: Boolean(e.animated) };
    }
    if (typeof e === 'string') {
        const m = e.match(/<(a?):[^:]+:(\d{17,20})>/);
        if (m) return { id: m[2], animated: m[1] === 'a' };
        // Semantic key (örn. 'security.shield' veya 'ui.next') doğrudan geçirildiyse registry üzerinden çöz
        const sem = emojiService.getButtonEmoji(e);
        if (sem) return sem;
        return e.trim() || undefined;
    }
    return undefined;
}

/**
 * Bot açıldığında Discord API'sinden en güncel uygulama emojilerini çekip merkezi registry & EMOJILER ile senkronize eder.
 */
async function emojileriSenkronizeEt(client) {
    try {
        if (!client?.application) return;
        const emojis = await client.application.emojis.fetch();
        for (const [id, emoji] of emojis) {
            EMOJILER[emoji.name] = new EmojiNesnesi(emoji.id, emoji.name, emoji.animated);
        }
        await emojiService.syncApplicationEmojis(client, { force: true }).catch(() => {});
        for (const regEntry of emojiRegistry.getAll()) {
            if (regEntry?.semanticKey && regEntry.id && regEntry.active !== false) {
                EMOJILER[regEntry.semanticKey] = new EmojiNesnesi(regEntry.id, regEntry.name, regEntry.animated);
            }
        }
        console.log(`✨ [Emojiler] ${emojis.size} adet uygulama emojisi merkezi registry ile senkronize edildi.`);
    } catch (error) {
        console.warn('[UYARI - emojileriSenkronizeEt]', error.message);
    }
}

/**
 * Güvenli EMOJILER Proxy:
 * Herhangi bir tanımsız property erişiminde asla 'undefined' dönmez;
 * semantic key ise merkezi emojiService fallback döner, aksi halde boş string döner.
 */
const GuvenliEMOJILER = new Proxy(EMOJILER, {
    get(target, prop, receiver) {
        if (typeof prop === 'symbol' || prop === 'inspect' || prop === 'valueOf' || prop === 'toString') {
            return Reflect.get(target, prop, receiver);
        }
        const val = Reflect.get(target, prop, receiver);
        if (val !== undefined && val !== null) return val;
        if (typeof prop === 'string' && prop.includes('.')) {
            const sem = emojiService.getEmojiMention(prop);
            if (sem) return sem;
        }
        return '';
    },
    set(target, prop, value) {
        return Reflect.set(target, prop, value);
    },
    has(target, prop) {
        return Reflect.has(target, prop);
    },
    deleteProperty(target, prop) {
        return Reflect.deleteProperty(target, prop);
    },
    ownKeys(target) {
        return Reflect.ownKeys(target);
    }
});

module.exports = {
    EmojiNesnesi,
    EMOJILER: GuvenliEMOJILER,
    emojiKaydet,
    emojiSil,
    emojileriSenkronizeEt,
    btnEmoji,
    emojiService,
    emojiRegistry,
    renderProgressBar
};
