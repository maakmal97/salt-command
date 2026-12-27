#!/usr/bin/env node
/* tools/placelist.mjs — THE LOCATIONS TO CHOOSE FROM AT ADD ID AND AMEND ID.
 *
 * Every location is listed, so one can be chosen. The list holds the owner's own areas. This file is two of its sources:
 * the 42 neighbourhoods printed on the owner's map of Kuala Lumpur, and the sub-districts of Selangor's districts from the
 * owner's list. The desk adds the localities already filed and every constituency, which it holds already.
 *
 * EACH NAME IS PLACED FROM GEONAMES' MALAYSIA FILE (MY.txt out of MY.zip, CC BY 4.0), downloaded by hand and
 * never committed: the rows whose name, ASCII name or any alternate name reads the same, inside the district it was listed
 * under, else inside its state, by the boundaries in geo/areas.json rather than GeoNames' own state codes (which file
 * Setapak under Selangor). A populated place is preferred, then a locality, then anything else; a bigger population breaks
 * a tie; rows of the top kind spread over more than about five kilometres with nothing to choose between them leave the
 * name ambiguous. A constituency or district of the same name in that state gives its label point. A name placed by none
 * of these is left off and named in `unresolved`, never guessed. A name already placed in another state is not placed
 * twice (the owner's list has Setapak and Sungai Besi under Selangor, and both lie in Kuala Lumpur). Points to 0.01 degrees.
 *
 * EVERY OTHER STATE IS LISTED TOO. A name of a state other than Kuala Lumpur, Selangor, Perak or Melaka is placed
 * inside the district it is listed under, else by the one town of the very name in its state, and may stand once in each state.
 *
 * A name GeoNames lacks or gives twice is placed by OpenStreetMap's settlement of the very name in that district (ODbL, by way of
 * Overture Maps), read once by tools/eastfetch.py --towns.
 *
 *   node tools/placelist.mjs --from <MY.txt> --osm <TOWNS.json> [--fetched YYYY-MM-DD]   write geo/placelist.json
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import POSITION from "../engine/position.mjs";
import { decodeRing, districtOf } from "./geo-rings.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(REPO, "geo", "placelist.json");
const FROM = process.argv.includes("--from") ? process.argv[process.argv.indexOf("--from") + 1] : null;
/* the day MY.zip was fetched, for the sources line, written as the line's other days are: --fetched YYYY-MM-DD, else today */
/* the settlements of Malaysia OpenStreetMap names, from tools/eastfetch.py --towns, for a name GeoNames lacks or gives twice */
const OSM = process.argv.includes("--osm") ? JSON.parse(readFileSync(process.argv[process.argv.indexOf("--osm") + 1], "utf8")) : null;
const FETCHED = new Date((process.argv.includes("--fetched") ? process.argv[process.argv.indexOf("--fetched") + 1] : new Date().toISOString().slice(0, 10)) + "T00:00:00Z")
  .toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
if (!FROM) { console.error("  FAIL  --from <MY.txt> is required: GeoNames' Malaysia file, unzipped"); process.exit(1); }
if (!OSM) { console.error("  FAIL  --osm <TOWNS.json> is required: tools/eastfetch.py --towns"); process.exit(1); }

/* his map of Kuala Lumpur, the grey neighbourhood names, as printed ("Kentonmen" is the map's spelling) */
const KUALA_LUMPUR = [
  "Kepong Baru", "Jinjang", "Taman Wahyu", "Batu Muda", "Taman Melati", "Danau Kota", "Setapak", "Sri Rampai", "Ayer Panas", "Semarak", "Kentonmen", "Sentul",
  "Manjalara", "Mont Kiara", "Duta", "Bukit Tunku", "Sungai Penchala", "Bukit Damansara", "TTDI",
  "Chow Kit", "Kampung Baru", "Datuk Keramat", "KLCC", "Ampang Hilir", "Pandan", "Pudu", "Maluri", "Shamelin",
  "Bangsar", "Brickfields", "Bandar Malaysia", "Taman Desa", "Kuchai", "Salak",
  "Sri Permaisuri", "Taman Midah", "Connaught", "Sungai Besi", "Alam Damai",
  "Taman OUG", "Sri Petaling", "Bukit Jalil",
];
/* his list of Selangor's sub-districts, district by district as he pasted it; the survey spells two districts Ulu */
const SELANGOR = {
  Gombak: ["Ulu Klang", "Ampang", "Setapak", "Batu Caves", "Selayang", "Rawang", "Taman Templer", "Sungai Buloh", "Kundang", "Batu 20", "Kampung Sungai Pusu"],
  "Ulu Langat": ["Kajang", "Beranang", "Cheras", "Hulu Langat", "Hulu Semenyih", "Kelanang", "Tanjong 12", "Tarun", "Sungai Makau", "Sungai Lui", "Sungai Kembong Beranang",
    "Sri Nanding", "Simpang Balak", "Rumah Murah Sungai Lui", "Kampung Sungai Tangkas", "Kacau", "Kampung Pasir Batu 14 Semenyih", "Desa Raya", "Sungai Raya", "Batu 26", "Batu 23"],
  "Ulu Selangor": ["Kuala Kubu Bharu", "Sungai Chick", "Ulu Yam", "Ulu Yam Baru", "Kerling", "Kuala Kalumpang", "Sungai Gumut", "Serendah", "Peretak", "Sungai Choh", "Bukit Beruntung", "Bukit Sentosa"],
  Klang: ["Klang", "Kapar", "Bukit Raja", "Port Klang", "Pandamaran", "Telok Menegun", "Taman Sri Muda", "Kota Kemuning", "Bukit Kemuning", "Batu 4"],
  "Kuala Langat": ["Bandar Saujana Putra", "Jenjarom", "Kanchong Darat", "Sijangkang", "Tongkah", "Teluk Datok", "Telok", "Sungai Raba", "Morib", "Permatang Pasir", "Kelanang Batu 6",
    "Kanchong", "Chodoi", "Bukit Changgang", "Batu", "Jugra"],
  "Kuala Selangor": ["Api-api", "Kuala Selangor", "Bukit Melawati", "Ijok", "Kampung Kuantan", "Kuala Sungai Buloh", "Pasangan", "Ulu Tinggi", "Ujong Permatang", "Tambak Jawa", "Taman PKNS",
    "Sungai Sembilang", "Simpang 3 Ijok", "Pasir Penambang", "Simpang 3", "Parit Mahang", "Kampung Baru Hulu Tiram Buruk", "Bukit Talang", "Bukit Belimbing"],
  Petaling: ["Petaling Jaya", "Subang Jaya", "Shah Alam", "Damansara", "Bandar Sri Damansara", "Country Heights", "Puchong", "Puchong Jaya", "Puchong Perdana", "Batu Tiga", "Sungai Besi",
    "Serdang", "Glenmarie", "Penaga", "Merbau Sempak", "Kayu Ara", "Desa Puchong"],
  "Sabak Bernam": ["Sabak", "Sungai Besar", "Sekinchan"],
  Sepang: ["Puchong", "Bukit Puchong 2", "16 Sierra", "Taman Putra Prima", "Taman Mas", "Taman Putra Perdana", "Taman Meranti Jaya", "Pulau Meranti", "Cyberjaya", "Dengkil", "Beranang", "Salak Tinggi"],
};
/* each district's towns and larger
   localities, the way Selangor's are listed, by the districts geo/areas.json carries (Muallim and Bagan Datuk included; the
   survey files Melaka as Malacca). Placed from GeoNames like the rest; a name it cannot place is left off and named. */
const PERAK = {
  Kinta: ["Ipoh", "Batu Gajah", "Chemor", "Tanjung Rambutan", "Menglembu", "Bercham", "Tambun", "Simpang Pulai", "Pasir Puteh", "Gunung Rapat", "Falim", "Lahat",
    "Pusing", "Tronoh", "Jelapang", "Buntong", "Silibin"],
  Kampar: ["Kampar", "Gopeng", "Malim Nawar", "Mambang Diawan", "Tanjung Tualang"],
  "Batang Padang": ["Tapah", "Bidor", "Sungkai", "Temoh", "Chenderiang", "Tapah Road"],
  Muallim: ["Tanjung Malim", "Slim River", "Behrang", "Trolak"],
  "Hilir Perak": ["Teluk Intan", "Langkap", "Changkat Jong", "Chikus", "Batak Rabit"],
  "Bagan Datuk": ["Bagan Datuk", "Hutan Melintang", "Sungai Sumun", "Rungkup"],
  "Perak Tengah": ["Seri Iskandar", "Parit", "Bota", "Lambor", "Kampung Gajah", "Pasir Salak"],
  Manjung: ["Sitiawan", "Lumut", "Seri Manjung", "Ayer Tawar", "Pantai Remis", "Beruas", "Pangkor", "Segari"],
  "Larut dan Matang": ["Taiping", "Kamunting", "Matang", "Kuala Sepetang", "Changkat Jering", "Trong", "Batu Kurau", "Simpang"],
  Kerian: ["Parit Buntar", "Bagan Serai", "Kuala Kurau", "Tanjung Piandang", "Alor Pongsu", "Semanggol"],
  Selama: ["Selama", "Rantau Panjang"],
  "Kuala Kangsar": ["Kuala Kangsar", "Sungai Siput", "Manong", "Padang Rengas", "Sauk"],
  "Hulu Perak": ["Gerik", "Lenggong", "Pengkalan Hulu"],
};
const MELAKA = {
  "Melaka Tengah": ["Melaka", "Ayer Keroh", "Bukit Baru", "Batu Berendam", "Klebang", "Bukit Katil", "Bachang", "Ujong Pasir", "Bukit Rambai", "Tanjung Kling",
    "Semabok", "Bukit Beruang", "Cheng", "Krubong", "Tangga Batu"],
  "Alor Gajah": ["Alor Gajah", "Masjid Tanah", "Durian Tunggal", "Lubok China", "Pulau Sebang", "Kuala Sungai Baru", "Simpang Ampat", "Lendu", "Rembia", "Kuala Linggi"],
  Jasin: ["Jasin", "Merlimau", "Bemban", "Selandar", "Asahan", "Nyalas", "Umbai", "Serkam", "Sungai Rambai"],
};

/* THE REST OF MALAYSIA ("for locality, need you to include the entirety of Malaysia"): each state's districts
   as geo/areas.json names them, each with its towns and larger localities, listed and placed as Perak's and Melaka's are.
   Putrajaya's localities are its precincts, on the map already. */
const REST = {
  Johor: {
    "Johor Bahru": ["Johor Bahru", "Skudai", "Tampoi", "Larkin", "Pasir Gudang", "Masai", "Permas Jaya", "Plentong", "Ulu Tiram", "Tebrau", "Gelang Patah", "Iskandar Puteri", "Nusajaya", "Kempas", "Pasir Pelangi",
      "Bukit Indah", "Taman Molek", "Taman Johor Jaya", "Taman Universiti", "Mutiara Rini", "Taman Perling", "Danga Bay", "Taman Daya", "Mount Austin", "Bandar Seri Alam", "Setia Tropika", "Horizon Hills", "Forest City", "Taman Scientex", "Taman Kota Masai", "Taman Rinting", "Bandar Baru Uda", "Bandar Dato Onn", "Taman Impian Emas", "Taman Sutera Utama", "Taman Ungku Tun Aminah", "Bandar Selesa Jaya", "Leisure Farm", "Sunway Iskandar", "Medini", "Puteri Harbour", "Teluk Danga", "Tasek Utara"],
    Kulai: ["Kulai", "Senai", "Kelapa Sawit", "Bandar Putra=Bandar Putra Kulai", "Sedenak", "Ayer Bemban", "Saleng", "Seelong", "Taib Andak", "Kangkar Pulai", "Bandar Indahpura"],
    "Kota Tinggi": ["Kota Tinggi", "Bandar Penawar", "Bandar Tenggara", "Pengerang", "Sungai Rengit", "Desaru", "Mawai", "Sedili Besar", "Sedili Kechil", "Tanjung Surat", "Teluk Ramunia", "Penyabong"],
    Pontian: ["Pontian Kechil", "Pontian Besar", "Pekan Nenas", "Kukup", "Benut", "Ayer Baloi", "Permas", "Rambah", "Serkat"],
    "Batu Pahat": ["Batu Pahat", "Yong Peng", "Ayer Hitam", "Parit Raja", "Rengit", "Senggarang", "Semerah", "Parit Sulong", "Sri Medan", "Sri Gading", "Tongkang Pechah", "Minyak Beku", "Chaah Bahru", "Peserai"],
    Muar: ["Muar", "Bandar Maharani", "Pagoh", "Parit Jawa", "Bukit Pasir", "Bakri", "Lenga", "Sungai Balang", "Bukit Naning", "Parit Bakar", "Bukit Kepong", "Maokil", "Bukit Bakri"],
    Tangkak: ["Tangkak", "Serom", "Bukit Gambir", "Sungai Mati", "Sagil", "Gerisek", "Bukit Serampang"],
    Segamat: ["Segamat", "Labis", "Jementah", "Batu Anam", "Buloh Kasap", "Bekok", "Chaah", "Gemas Baharu", "Pogoh", "Bandar IOI Segamat"],
    Kluang: ["Kluang", "Simpang Renggam", "Renggam", "Paloh", "Kahang", "Layang-Layang", "Machap", "Niyor", "Bandar Seri Impian"],
    Mersing: ["Mersing", "Endau", "Jemaluang", "Padang Endau", "Air Papan"],
  },
  Kedah: {
    "Kota Setar": ["Alor Setar", "Anak Bukit", "Kuala Kedah", "Langgar", "Kepala Batas", "Simpang Empat", "Simpang Kuala", "Kota Sarang Semut", "Bukit Pinang", "Alor Merah", "Mergong", "Tandop", "Gunong"],
    "Kuala Muda": ["Sungai Petani", "Bedong", "Gurun", "Merbok", "Tikam Batu", "Tanjung Dawai", "Kota Kuala Muda", "Bukit Selambau", "Semeling", "Jeniang", "Sungai Lalang", "Padang Tembusu=Padang Temusu", "Bandar Laguna Merbok", "Lagenda Heights", "Sungai Layar", "Bandar Perdana", "Bandar Mutiara", "Bandar Puteri Jaya"],
    Kulim: ["Kulim", "Lunas", "Padang Serai", "Karangan", "Mahang", "Junjung", "Sungai Karangan", "Labu Besar", "Sedim", "Sungai Kob", "Padang Cina", "Naga Lilit", "Kelang Lama", "Keladi", "Sungai Ular", "Sidam"],
    "Kubang Pasu": ["Jitra", "Changlun", "Bukit Kayu Hitam", "Ayer Hitam", "Kodiang", "Tunjang", "Sintok", "Napoh=Napuh", "Kerpan", "Megat Dewa", "Sanglang", "Pekan Sungai Korok", "Bandar Darul Aman"],
    Baling: ["Baling", "Kupang", "Kuala Ketil", "Kuala Pegang", "Tawar", "Parit Panjang", "Pulai", "Malau", "Siong", "Bongor", "Teloi Kanan"],
    Yan: ["Yan", "Guar Chempedak", "Sungai Limau", "Singkir", "Sungai Yan", "Yan Kechil", "Dulang"],
    Pendang: ["Pendang", "Tanah Merah", "Kobah", "Sungai Tiang", "Tokai", "Ayer Puteh", "Kubur Panjang"],
    Sik: ["Sik", "Jeneri", "Gulau", "Batu Lima", "Belantik=Belantek", "Sok"],
    "Padang Terap": ["Kuala Nerang", "Naka", "Padang Sanai", "Pedu", "Lubok Merbau", "Durian Burung"],
    "Pokok Sena": ["Pokok Sena", "Bukit Lada", "Jabi", "Derang"],
    "Bandar Baharu": ["Bandar Baharu", "Serdang", "Selama", "Sungai Kecil Hilir", "Lubuk Buntar=Lubok Buntar", "Relau", "Bagan Samak"],
    Langkawi: ["Kuah", "Padang Matsirat=Padang Mat Sirat", "Pantai Cenang", "Pantai Tengah", "Ayer Hangat", "Ulu Melaka", "Teluk Datai", "Kedawang", "Pulau Tuba", "Kuala Teriang", "Tanjung Rhu", "Kilim", "Kok"],
  },
  Perlis: { Perlis: ["Kangar", "Arau", "Kuala Perlis", "Padang Besar", "Kaki Bukit", "Beseri", "Simpang Empat", "Chuping", "Mata Ayer", "Wang Kelian", "Santan", "Titi Tinggi", "Abi", "Seriab", "Jejawi", "Pauh"] },
  Penang: {
    "Timur Laut": ["George Town", "Ayer Itam", "Gelugor=Glugor", "Jelutong", "Tanjung Bungah", "Batu Ferringhi", "Tanjung Tokong", "Pulau Tikus", "Paya Terubong", "Bukit Bendera", "Bukit Jambul", "Farlim", "Batu Uban", "Batu Lanchang"],
    "Barat Daya": ["Balik Pulau", "Bayan Lepas", "Bayan Baru", "Batu Maung", "Teluk Kumbar", "Sungai Ara", "Relau", "Teluk Bahang", "Permatang Damar Laut", "Gertak Sanggul", "Pulau Betong", "Sungai Nibong", "Sungai Pinang", "Pantai Aceh", "Batu Hitam", "Pondok Upih", "Sungai Tiram", "Bukit Gemuruh", "Titi Teras", "Sungai Burung", "Sungai Rusa", "Telaga Batu"],
    "Seberang Perai Utara": ["Butterworth", "Kepala Batas", "Penaga", "Tasek Gelugor", "Bagan Ajam", "Mak Mandin", "Pongsu Seribu", "Pinang Tunggal", "Bertam", "Sungai Dua", "Teluk Air Tawar", "Bagan Dalam", "Kuala Muda", "Ara Kuda", "Bagan Jermal", "Sungai Puyu"],
    "Seberang Perai Tengah": ["Bukit Mertajam", "Perai", "Seberang Jaya", "Permatang Pauh", "Alma", "Juru", "Kubang Semang", "Machang Bubok", "Penanti", "Bukit Minyak", "Berapit", "Bukit Tengah", "Bandar Perda", "Permatang Tinggi"],
    "Seberang Perai Selatan": ["Nibong Tebal", "Simpang Ampat", "Sungai Bakap", "Sungai Jawi", "Batu Kawan", "Bukit Tambun", "Valdor=Val Dor", "Tasek", "Jawi", "Sungai Acheh", "Sungai Udang Besar", "Bandar Cassia"],
  },
  Kelantan: {
    "Kota Bharu": ["Kota Bharu", "Kubang Kerian", "Pengkalan Chepa", "Ketereh", "Melor", "Kadok", "Wakaf Che Yeh", "Panji", "Peringat", "Kok Lanas", "Kemumin", "Badang", "Pasir Tumboh", "Kedai Mulong", "Bunut Payong"],
    Bachok: ["Bachok", "Jelawat", "Pantai Irama", "Tawang", "Perupok", "Bekelam", "Telong", "Melawi"],
    "Pasir Mas": ["Pasir Mas", "Rantau Panjang", "Gual Periok=Gual Periuk", "Bunut Susu", "Lemal", "To' Uban"],
    Tumpat: ["Tumpat", "Wakaf Bharu", "Pengkalan Kubor", "Palekbang", "Geting", "Chabang Empat", "Jal Besar", "Pasir Pekan"],
    "Pasir Puteh": ["Pasir Puteh", "Selising", "Cherang Ruku", "Jeram", "Semerak", "Tok Bali", "Bukit Jawa", "Limbongan"],
    "Tanah Merah": ["Tanah Merah", "Gual Ipoh", "Batu Gajah", "Kusial", "Bukit Bunga"],
    Machang: ["Machang", "Pulai Chondong", "Temangan", "Labok", "Pangkal Meleret"],
    "Kuala Krai": ["Kuala Krai", "Manek Urai", "Dabong", "Batu Mengkebang", "Kuala Gris"],
    Jeli: ["Jeli", "Ayer Lanas", "Kuala Balah", "Batu Melintang", "Lubok Bongor=Lubuk Bongor", "Bukit Jering"],
    "Gua Musang": ["Gua Musang", "Bertam", "Limau Kasturi"],
    "Kecil Lojing": ["Lojing", "Kuala Betis", "Hendrop"],
  },
  Terengganu: {
    "Kuala Terengganu": ["Kuala Terengganu", "Batu Buruk", "Cabang Tiga", "Manir", "Chendering=Cenering", "Bukit Besar", "Tok Jamal"],
    "Kuala Nerus": ["Seberang Takir", "Gong Badak", "Batu Rakit", "Tepoh", "Pulau Redang"],
    Marang: ["Marang", "Bukit Payong", "Wakaf Tapai", "Pulau Kerengga", "Rusila", "Merchang", "Rhu Muda=Ru Muda", "Alor Limbat"],
    Dungun: ["Dungun", "Kuala Dungun", "Paka", "Bukit Besi", "Rantau Abang", "Sura", "Al Muktafi Billah Shah", "Kuala Paka"],
    Kemaman: ["Chukai", "Kerteh", "Kijal", "Kemasek=Kemasik", "Cheneh", "Air Jernih", "Binjai", "Bandi", "Kuala Kemaman", "Neram Satu", "Kemaman"],
    Besut: ["Kampung Raja", "Jerteh", "Kuala Besut", "Pasir Akar", "Jabi", "Tembila", "Gong Kedak", "Alor Lintang", "Kerandang", "Telaga Papan", "Kota Putera"],
    Setiu: ["Bandar Permaisuri", "Sungai Tong", "Chalok", "Penarik", "Rhu Tapai=Ru Tapai", "Langkap", "Merang", "Guntung", "Permaisuri", "Rhu Sepuluh=Ru Sepuluh"],
    "Hulu Terengganu": ["Kuala Berang", "Ajil", "Jenagor=Jenagur", "Kuala Telemong", "Kuala Por", "Menerong"],
  },
  Pahang: {
    Kuantan: ["Kuantan", "Gambang", "Beserah", "Balok=Baluk", "Sungai Lembing", "Indera Mahkota", "Bukit Goh", "Jaya Gading", "Cherating", "Teluk Cempedak", "Tanjung Lumpur", "Penor", "Kubang Buaya", "Sungai Pancing Timur", "Sungai Karang", "Bandar Damansara Kuantan", "Indera Sempurna", "Bukit Setongkol", "Kota Sultan Ahmad Shah=Kota Sultan Ahmad Shah (KOTASAS)"],
    Pekan: ["Pekan", "Nenasi", "Peramu", "Chini", "Paloh Hinai=Paluh Hinai", "Kuala Pahang", "Lepar", "Ganchong", "Pulau Rusa", "Belimbing"],
    Rompin: ["Kuala Rompin", "Muadzam Shah=Bandar Muadzam Shah", "Tioman", "Endau", "Bukit Ibam", "Tekek", "Leban Chondong=Leban Condong", "Rompin", "Juara", "Tanjung Gemok", "Bandar Tun Abdul Razak"],
    Maran: ["Maran", "Bandar Tun Abdul Razak", "Bandar Pusat Jengka=Bandar Jengka", "Chenor", "Luit", "Sri Jaya", "Kuala Sentul", "Kertau"],
    Temerloh: ["Temerloh", "Mentakab", "Lanchang=Lancang", "Kuala Krau", "Kerdau", "Sanggang", "Bangau", "Paya Pulai"],
    Bera: ["Triang", "Bandar Bera", "Mengkarak", "Kemayan", "Bera", "Mengkuang", "Durian Tawar", "Tembangau", "Tementi", "Rentam"],
    Bentong: ["Bentong", "Karak", "Genting Highlands", "Bukit Tinggi", "Janda Baik", "Telemong", "Manchis", "Lurah Bilut", "Ketari", "Pelangai", "Sabai", "Kemansul", "Gohtong Jaya"],
    Raub: ["Raub", "Dong", "Sungai Ruan", "Bukit Fraser", "Tras", "Batu Talam", "Cheroh", "Sang Lee", "Gali", "Sempalit"],
    Lipis: ["Kuala Lipis", "Benta", "Padang Tengku", "Sungai Koyan", "Merapoh", "Mela", "Kuala Medang", "Jerkoh", "Bukit Betong", "Budu"],
    Jerantut: ["Jerantut", "Damak", "Kuala Tahan", "Kuala Tembeling", "Pulau Tawar", "Sungai Tekam", "Tebing Tinggi"],
    "Cameron Highlands": ["Tanah Rata", "Brinchang", "Ringlet", "Kampung Raja", "Kea Farm", "Tringkap", "Kuala Terla", "Bertam Valley", "Lembah Bertam", "Blue Valley"],
  },
  "Negeri Sembilan": {
    Seremban: ["Seremban", "Seremban 2", "Nilai", "Mantin", "Senawang", "Labu", "Rasah", "Ampangan", "Paroi", "Sikamat", "Mambau", "Rantau", "Pajam", "Bandar Baru Nilai", "Bandar Seri Sendayan", "Lenggeng", "Pantai",
      "Bandar Enstek=Bandar Baru Enstek", "Temiang", "Rahang", "Tiroi", "Seremban 3", "Seremban Jaya", "Bandar Baru Enstek", "Sungai Gadut", "Lobak", "Bandar Ainsdale", "Bandar Tasik Senangin", "Kota Seriemas", "Nilai Impian"],
    "Port Dickson": ["Port Dickson", "Lukut", "Teluk Kemang", "Si Rusa", "Linggi", "Pasir Panjang", "Chuah", "Bukit Pelandok", "Pengkalan Kempas", "Springhill", "Bagan Pinang", "Bandar Springhill", "Teluk Pelanduk"],
    Rembau: ["Rembau", "Kota", "Chembong", "Pedas", "Chengkau", "Batu Hampar", "Astana Raja", "Lubok China", "Titian Bintangor"],
    Tampin: ["Tampin", "Gemas", "Gemencheh", "Ayer Kuning", "Repah", "Air Kuning Selatan=Ayer Kuning Selatan", "Keru", "Batang Melaka", "Pasir Besar"],
    "Kuala Pilah": ["Kuala Pilah", "Juasseh", "Johol", "Senaling", "Seri Menanti", "Tanjung Ipoh", "Terachi", "Parit Tinggi", "Dangi", "Inas", "Ulu Bendul=Ulu Bendol", "Ampang Tinggi"],
    Jempol: ["Bahau", "Bandar Seri Jempol", "Batu Kikir", "Rompin", "Kuala Jempol", "Mahsan", "Ayer Hitam", "Jelai"],
    Jelebu: ["Kuala Klawang", "Titi", "Simpang Durian", "Simpang Pertang", "Petaling", "Pertang", "Peradong"],
  },
  Sabah: {
    "Kota Kinabalu": ["Kota Kinabalu", "Likas", "Inanam", "Tanjung Aru", "Luyang", "Menggatal", "Kolombong", "Karamunsing", "Pulau Gaya", "Damai", "Bukit Padang", "Sembulan"],
    Penampang: ["Donggongon", "Penampang", "Kepayan", "Moyog", "Kasigui", "Terawi", "Sugud"],
    Putatan: ["Putatan", "Petagas", "Lok Kawi", "Meruntum=Moruntum"],
    Papar: ["Papar", "Kinarut", "Bongawan", "Kimanis", "Benoni", "Pengalat=Pangalat Besar", "Kawang"],
    Tuaran: ["Tuaran", "Tamparuli", "Tenghilan", "Kiulu", "Mengkabong", "Topokon", "Berungis", "Karambunai", "Indai", "Telipok"],
    "Kota Belud": ["Kota Belud", "Tempasuk", "Usukan", "Kelawat", "Taginambur", "Rampayan", "Pandasan", "Pekan Nabalu"],
    Ranau: ["Ranau", "Kundasang", "Poring", "Bundu Tuhan", "Nalapak", "Matupang", "Randagong"],
    Kudat: ["Kudat", "Sikuati", "Matunggong", "Karakit", "Limau-Limauan", "Tinangol", "Pinawantai", "Tiga Papan"],
    "Kota Marudu": ["Kota Marudu", "Langkon", "Tandek", "Bandau", "Goshen", "Masolog", "Ongkilan", "Tagarah"],
    Pitas: ["Pitas", "Pinggan-Pinggan", "Kanibongan", "Rosob", "Telaga", "Dandon", "Malubang"],
    Sandakan: ["Sandakan", "Sungai Sibuga", "Batu Sapi", "Sepilok", "Elopura", "Pulau Berhala", "Bandar Sibuga Jaya", "Buli Sim Sim"],
    Beluran: ["Beluran", "Pamol", "Paitan", "Sungai Sungai", "Klagan", "Lingkabau", "Trusan"],
    Telupid: ["Telupid", "Tawai", "Kiabau"],
    Kinabatangan: ["Kinabatangan", "Sukau", "Bukit Garam", "Batu Puteh", "Bilit", "Lamag", "Abai", "Deramakot", "Kuamut", "Tomanggong"],
    Tongod: ["Tongod", "Entilibon", "Kuamut", "Pinangah"],
    "Lahad Datu": ["Lahad Datu", "Silam", "Tungku", "Segama", "Silabukan", "Bakapit", "Bandar Sahabat", "Tambisan", "Tanjung Labian=Tanjong Labian", "Bandar Cendrawasih", "Bandar Fajar Harapan"],
    Kunak: ["Kunak", "Mostyn", "Pangi"],
    Semporna: ["Semporna", "Bum-Bum", "Tagasan", "Kabogan", "Balimbang", "Larapan", "Kobang"],
    Tawau: ["Tawau", "Apas", "Merotai", "Kinabutan", "Tanjung Batu", "Batu Payung=Batu Payong", "Quoin Hill", "Tiger", "Bombalai", "Taman Seri Balung"],
    Kalabakan: ["Kalabakan", "Wallace Bay", "Serudong", "Luasong", "Umas Umas", "Merotai"],
    Keningau: ["Keningau", "Bingkor", "Apin-Apin", "Liawan", "Sook", "Dalit", "Tulid"],
    Tambunan: ["Tambunan", "Tobo", "Sunsuron", "Kirokot", "Monsok", "Rompon", "Kuala Monsok", "Tikolod"],
    Tenom: ["Tenom", "Kemabong", "Melalap", "Lagud", "Tomani", "Pangi"],
    Nabawan: ["Nabawan", "Pensiangan", "Sapulut", "Salung", "Pagalungan=Pagalunggan", "Tetagas"],
    Beaufort: ["Beaufort", "Membakut", "Weston", "Lumadan", "Halogilat=Haligolat", "Kota Klias", "Saliwangan", "Lumat"],
    "Kuala Penyu": ["Kuala Penyu", "Menumbok", "Kilugus=Kalugus", "Mansud", "Tempurong", "Bundu"],
    Sipitang: ["Sipitang", "Mesapol", "Long Pasia", "Mendulong=Mendolong", "Long Miau", "Lubok"],
  },
  Labuan: { Labuan: ["Victoria=Bandar Labuan", "Labuan", "Layang-Layangan", "Rancha-Rancha", "Kiamsam=Kiam Sam", "Sungai Lada", "Bukit Kalam", "Pohon Batu", "Ganggarak", "Gersik",
    "Sungai Bedaun=Sungai Berdaun", "Sungai Labu", "Lajau", "Merinding", "Nagalang", "Pantai"] },
  Sarawak: {
    Kuching: ["Kuching", "Petra Jaya", "Batu Kawa=Batu Kawah", "Santubong", "Matang", "Pending", "Stutong", "Bako", "Siburan", "Padawan", "Kota Sentosa", "Buntal", "Sejingkat=Sijingkat",
      "Bintawa", "Muara Tebas", "Batu Kitang", "Semariang=Bandar Samariang", "Annah Rais", "Bengoh", "Teng Bukap", "Beratok", "Demak Laut", "Muara Tabuan", "Stampin Baru", "Stutong Baru", "Tabuan Tranquility", "Beliong"],
    Bau: ["Bau", "Siniawan", "Krokong", "Serikin", "Buso", "Tondong=Tundong", "Stass", "Musi", "Taiton", "Jambusan"],
    Lundu: ["Lundu", "Sematan", "Biawak", "Pueh", "Teluk Melano"],
    Samarahan: ["Kota Samarahan", "Muara Tuang", "Melayu", "Kota Padawan"],
    Asajaya: ["Asajaya", "Sadong Jaya", "Semera", "Sambir"],
    Simunjan: ["Simunjan"],
    Gedong: ["Gedong"],
    Sebuyau: ["Sebuyau", "Sebangan", "Entangor"],
    Serian: ["Serian", "Balai Ringin", "Tarat", "Ampungan", "Sungai Pinang", "Baki Baru", "Pekan Batu 29", "Tebakang"],
    Tebedu: ["Tebedu", "Mongkos", "Kujang"],
    "Sri Aman": ["Sri Aman", "Simanggang", "Klauh", "Temudok", "Melugu", "Bakong", "Batu Lintang"],
    Lingga: ["Lingga", "Banting", "Stumbin", "Bijat"],
    Pantu: ["Pantu", "Selanjan", "Pasar Lachau"],
    "Lubok Antu": ["Lubok Antu", "Engkilili", "Batang Ai", "Merindun=Meridun", "Batu Lintang", "Jelukong"],
    Betong: ["Betong", "Spaoh", "Debak", "Layar", "Rimbas", "Penom", "Empaong"],
    Pusa: ["Pusa", "Beladin", "Maludam", "Debak", "Serabang=Sarabang"],
    Saratok: ["Saratok", "Kaki Wong", "Budu"],
    Kabong: ["Kabong", "Roban", "Nyabor", "Gerigat", "Alit", "Perpat"],
    Sarikei: ["Sarikei", "Bulat", "Selalang", "Jakar"],
    Meradong: ["Bintangor", "Meradong", "Binatang", "Kelupu"],
    Julau: ["Julau", "Meluan"],
    Pakan: ["Pakan", "Wuak"],
    Sibu: ["Sibu", "Sungai Merah", "Rantau Panjang", "Durin", "Bawang Assan", "Salim", "Sibu Jaya", "Teku", "Permai Jaya"],
    Kanowit: ["Kanowit", "Machan", "Ngemah", "Dap", "Nanga Dap"],
    Selangau: ["Selangau", "Stapang", "Tamin"],
    Mukah: ["Mukah", "Balingian", "Penipah", "Judan", "Jebungan", "Petanak"],
    Dalat: ["Dalat", "Oya", "Medong", "Narub", "Balan", "Kakan"],
    Matu: ["Matu", "Igan", "Jemoreng", "Tian"],
    Daro: ["Daro", "Pulau Bruit", "Semop", "Bruit", "Tekajong", "Penyuai"],
    "Tanjung Manis": ["Tanjung Manis", "Belawai", "Jerijeh", "Rajang", "Paloh", "Serdeng"],
    Kapit: ["Kapit", "Nanga Merit", "Baleh"],
    Song: ["Song", "Katibas", "Nanga Ngemah"],
    Belaga: ["Belaga", "Sungai Asap", "Long Murum"],
    "Bukit Mabong": ["Putai", "Long Singut", "Rumah Jagong"],
    Bintulu: ["Bintulu", "Tanjung Kidurong", "Kuala Nyalau"],
    Sebauh: ["Sebauh", "Pandan", "Tubau", "Labang"],
    Tatau: ["Tatau", "Kuala Tatau", "Sangan"],
    Miri: ["Miri", "Lutong", "Permyjaya", "Pujut", "Piasau", "Tudan", "Senadin", "Riam", "Kuala Baram", "Lambir", "Krokop", "Taman Tunku", "Lopeng", "Bakam", "Luak", "Sungai Tujoh", "Piasau Utara", "Marina ParkCity", "Tanjung Lobang", "Holiday Park", "Lutong Baru", "Vista Perdana", "Bario", "Long Banga", "Long Lellang", "Long Seridan"],
    Subis: ["Bekenu", "Batu Niah", "Niah", "Sibuti", "Suai", "Kuala Niah", "Kuala Suai"],
    Marudi: ["Marudi", "Bakong", "Mulu", "Linei", "Long Ikang"],
    Beluru: ["Beluru", "Lapok", "Bakong", "Long Jegan", "Long Teran Kanan", "Long Teru"],
    "Telang Usan": ["Long Lama", "Long San", "Long Akah", "Lio Matoh", "Long Bemang", "Long Moh", "Long Bedian", "Long Miri", "Long Laput"],
    Limbang: ["Limbang", "Nanga Medamit", "Pandaruan", "Kubong", "Ukong", "Batu Danau", "Mulu", "Batu Lintang", "Berawan", "Ranggau"],
    Lawas: ["Lawas", "Sundar", "Trusan", "Merapok", "Long Semadoh", "Ba'kelalan", "Punang", "Awat-Awat", "Long Sukang", "Long Tuma", "Kuala Lawas", "Mengkalap"],
  },
};

/* AND THE TOWNS MISSING FROM THE FIRST FOUR STATES (the same word): the larger ones his own lists and the towns of Perak and
   Melaka left out, listed as the rest of Malaysia's are. */
const MORE = {
  "Kuala Lumpur": { "Kuala Lumpur": ["Bukit Bintang", "Seputeh", "Kepong", "Desa ParkCity", "Taman Connaught", "Kuchai Lama", "Bandar Menjalara", "Taman Tun Dr Ismail", "Pantai Dalam", "Bandar Sri Permaisuri", "Pandan Perdana", "Kampung Pandan",
    "Setiawangsa", "Wangsa Maju", "Taman Duta", "Segambut", "Salak Selatan"] },
  Selangor: {
    Petaling: ["Bandar Sunway", "Kota Damansara", "Bandar Utama", "Ara Damansara", "Putra Heights", "Setia Alam", "Elmina", "Denai Alam", "Damansara Damai", "Damansara Jaya", "Damansara Utama", "Mutiara Damansara", "Bandar Kinrara",
      "Bukit Rahman Putra", "Kelana Jaya", "Seri Kembangan", "Bukit Jelutong", "Paya Jaras", "Subang Bestari", "Bandar Puchong Jaya", "Bandar Puteri Puchong", "Sungai Way", "Tropicana Indah", "UEP Subang Jaya", "SS2"],
    "Ulu Langat": ["Bangi", "Bandar Baru Bangi", "Semenyih", "Bandar Mahkota Cheras", "Bandar Tun Hussein Onn", "Bandar Sungai Long", "Balakong", "Pandan Indah", "Ampang Jaya", "Bandar Seri Putra", "Bandar Damai Perdana", "Bangi Lama"],
    Sepang: ["Sepang", "Sungai Pelek", "Kota Warisan", "Bandar Baru Salak Tinggi", "Bandar Bukit Puchong", "Sunsuria City", "IOI Resort City"],
    Klang: ["Meru", "Bandar Botanic", "Bandar Parklands", "Bandar Bukit Raja", "Bandar Bukit Tinggi", "Bandar Sultan Suleiman", "Teluk Pulai", "Bagan Pulau Ketam"],
    "Kuala Langat": ["Teluk Panglima Garang", "Tanjung Sepat", "Bandar Rimbayu", "Tropicana Aman", "Eco Sanctuary", "Olak Lempit"],
    "Kuala Selangor": ["Bestari Jaya", "Tanjung Karang", "Bandar Puncak Alam", "Bandar Saujana Utama", "Assam Jawa", "Eco Grandeur"],
    Gombak: ["Kuang", "Batu Arang", "Taman Melawati", "Bandar Country Homes", "Bandar Tasik Puteri", "Kota Puteri", "Kota Emerald", "Hulu Kelang", "Bukit Antarabangsa", "Taman Greenwood"],
    "Ulu Selangor": ["Batang Kali", "Rasa", "Gedangsa", "Lembah Beringin", "Bernam Jaya", "Antara Gapi"],
    "Sabak Bernam": ["Sabak Bernam"],
  },
  Perak: {
    Muallim: ["Tanjong Malim", "Proton City"], Kinta: ["Ulu Kinta", "Manjoi", "Meru Raya", "Medan Ipoh", "Bandar Seri Botani", "Bukit Merah"], Manjung: ["Pulau Pangkor", "Changkat Keruing=Cangkat Keruing"],
    "Perak Tengah": ["Bota Kiri", "Bota Kanan", "Titi Gantung"], "Kuala Kangsar": ["Enggor", "Kati", "Talang", "Bukit Chandan"], "Hilir Perak": ["Chenderong Balai", "Sungai Durian"], Kerian: ["Bagan Tiang", "Simpang Lima"],
    "Larut dan Matang": ["Aulong", "Pokok Assam", "Asam Kumbang", "Bukit Gantang"], "Bagan Datuk": ["Teluk Bharu"], Selama: ["Redang Panjang"],
  },
  Malacca: { "Melaka Tengah": ["Ayer Molek", "Teluk Mas", "Tanjung Minyak", "Sungai Udang", "Bukit Baharu", "Klebang Besar", "Malim Jaya"], "Alor Gajah": ["Tebong", "Machap Baru", "Pantai Belimbing", "Ramuan China Kechil"] },
};

const A = JSON.parse(readFileSync(resolve(REPO, "geo", "areas.json"), "utf8"));
const SHAPES = A.districts.map((d) => ({ id: d.id, rings: d.rings.map(decodeRing) })), HELD = new Map();
const inDistrict = (d, lat, lng) => {                  // read once a point: a coastal town takes its district as the desk gives it
  const k = lat + "," + lng;
  if (!HELD.has(k)) HELD.set(k, (districtOf([lng, lat], SHAPES) || {}).id);
  return HELD.get(k) === d.id;
};
const r2 = (v) => Math.round(v * 100) / 100;
const keys = (n) => { const k = POSITION.placeKey(n); return [k, POSITION.placeBare(k)]; };

/* GeoNames, indexed by every Latin-script name a row answers to */
const RANK = { P: 0, L: 1 };
const byKey = new Map();
for (const line of readFileSync(FROM, "utf8").split("\n")) {
  const c = line.split("\t");
  if (c.length < 15) continue;
  const row = { lat: +c[4], lng: +c[5], cls: c[6], itself: c[7] === "LCTY" || c[7] === "ISL", pop: +c[14] || 0 };
  const names = new Set([c[1], c[2], ...String(c[3] || "").split(",")].filter((x) => x && /^[\x20-\x7e]+$/.test(x)));
  for (const n of names) for (const k of keys(n)) { if (!k) continue; if (!byKey.has(k)) byKey.set(k, new Set()); byKey.get(k).add(row); }
}

/* by OpenStreetMap: a settlement of the very name inside the district it is listed under, the largest kind first; two of a kind more than
   about five kilometres apart stay ambiguous. Each row is [name, Malay name, English name, kind, latitude, longitude]. */
const KINDS = ["city", "town", "macrohood", "village", "neighborhood", "locality", "hamlet", "microhood"], byOsm = new Map();
for (const r of OSM.rows) for (const k of new Set(r.slice(0, 3).filter(Boolean).map((n) => POSITION.placeKey(n)))) { if (!byOsm.has(k)) byOsm.set(k, []); byOsm.get(k).push(r); }
function osmPlace(name, state, districtName) {
  const d = A.districts.find((x) => x.state === state && x.name === (districtName || state));
  const here = d ? (byOsm.get(POSITION.placeKey(name)) || []).filter((r) => inDistrict(d, r2(r[4]), r2(r[5]))) : [];
  for (const kind of KINDS) {
    const top = here.filter((r) => r[3] === kind), lats = top.map((r) => r[4]), lngs = top.map((r) => r[5]);
    if (!top.length) continue;
    if (Math.max(...lats) - Math.min(...lats) > 0.05 || Math.max(...lngs) - Math.min(...lngs) > 0.05) return "ambiguous";
    return [r2(lats.reduce((a, b) => a + b, 0) / top.length), r2(lngs.reduce((a, b) => a + b, 0) / top.length)];
  }
  return null;
}

/* the one town of the very name in the whole state by OpenStreetMap, wherever the list puts it */
function elsewhere(name, state) {
  const here = (byOsm.get(POSITION.placeKey(name)) || []).filter((r) => ["city", "town", "village"].includes(r[3]) && A.districts.some((d) => d.state === state && inDistrict(d, r2(r[4]), r2(r[5]))));
  return here.length === 1 ? [r2(here[0][4]), r2(here[0][5])] : null;
}

const townsOf = (name) => [...(byKey.get(POSITION.placeKey(name)) || [])].filter((r) => r.cls === "P");
/* the last resort for a name of the rest of Malaysia: the one town of the very name in its state, the lists' districts being hand work */
function stateTown(name, state) {
  const here = townsOf(name).filter((r) => A.districts.some((d) => d.state === state && inDistrict(d, r2(r.lat), r2(r.lng))));
  return here.length === 1 ? [r2(here[0].lat), r2(here[0].lng)] : null;
}

function place(name, state, districtName, strict) {
  const inState = A.districts.filter((d) => d.state === state), listed = inState.find((d) => d.name === districtName);
  const rows = [...new Set(keys(name).flatMap((k) => [...(byKey.get(k) || [])]))];
  if (strict) {                                          // a settlement or an island alone: GeoNames' hills, capes and districts share their towns' names
    const here = townsOf(name).filter((r) => inDistrict(listed, r2(r.lat), r2(r.lng)));   // a town of the very name comes before a Kampung or a Taman of it
    if (here.length === 1) return [r2(here[0].lat), r2(here[0].lng)];
    for (let i = rows.length - 1; i >= 0; i--) if (rows[i].cls !== "P" && !rows[i].itself) rows.splice(i, 1);
  }
  for (const pool of [listed ? [listed] : null, strict ? null : inState].filter(Boolean)) {
    const here = rows.filter((r) => pool.some((d) => inDistrict(d, r2(r.lat), r2(r.lng))));   // the point as the desk will hold it
    if (!here.length) continue;
    const best = Math.min(...here.map((r) => RANK[r.cls] ?? 2));
    const top = here.filter((r) => (RANK[r.cls] ?? 2) === best).sort((p, q) => q.pop - p.pop);
    if (top[0].pop > 0 && top[0].pop > (top[1] ? top[1].pop : 0)) return [r2(top[0].lat), r2(top[0].lng)];
    const lats = top.map((r) => r.lat), lngs = top.map((r) => r.lng);
    if (Math.max(...lats) - Math.min(...lats) <= 0.05 && Math.max(...lngs) - Math.min(...lngs) <= 0.05) {
      return [r2(lats.reduce((a, b) => a + b, 0) / lats.length), r2(lngs.reduce((a, b) => a + b, 0) / lngs.length)];
    }
    return "ambiguous";
  }
  const own = (x) => POSITION.placeKey(x) === POSITION.placeKey(name);
  const seat = A.areas.find((a) => own(a.short) && A.districts.find((d) => d.id === a.district).state === state);
  if (seat) return [r2(seat.label[1]), r2(seat.label[0])];
  const dist = inState.find((d) => own(d.name));
  return dist && !strict ? [r2(dist.label[1]), r2(dist.label[0])] : null;
}

/* read by hand where the two sources stand apart: OpenStreetMap's Sepang is the municipality and its Selama a tract, GeoNames' the
   towns; and of the owner's own lists, three GeoNames put on a hotel, a hill and a river mouth of the same name */
const BY_GEONAMES = new Set(["Selama", "Sepang"]), BY_OSM = new Set(["Taman Midah", "Bukit Kemuning", "Kuala Sepetang"]);
const names = [], unresolved = [], apart = [], strays = [], placedKeys = new Set();
/* `rest`: a name of the rest of Malaysia is not placed by a like name elsewhere in its state, since the same name often stands in
   two districts, and it may stand once in each state, since the same name often stands in two */
const take = (entry, state, district, rest) => {
  const [n, as] = entry.split("=");                       // "Shown=As the source spells it"
  const key = POSITION.placeKey(n), here = key + "|" + state;
  if (placedKeys.has(rest ? here : key)) return;
  let p = place(as || n, state, district, rest);
  const o = [osmPlace(as || n, state, district), as && osmPlace(n, state, district)].find(Array.isArray);
  /* the two sources are held against each other: OpenStreetMap's point is surveyed where GeoNames' is often a map sheet's, so for a name of the
     rest of Malaysia it is the one taken, and a name the two put more than five kilometres apart is printed, to be read by hand */
  const d = (p1, p2) => Math.hypot(p1[0] - p2[0], p1[1] - p2[1]) * 111.2;
  if (Array.isArray(p) && o && d(p, o) > 5 && !BY_GEONAMES.has(n) && !BY_OSM.has(n)) apart.push(`${n} (${district || state}) ${d(p, o).toFixed(0)} km: GeoNames ${p}, OpenStreetMap ${o}`);
  if (Array.isArray(p) && !o && rest) { const e = elsewhere(as || n, state); if (e && d(p, e) > 5) apart.push(`${n} (${district}) ${d(p, e).toFixed(0)} km: GeoNames ${p}, OpenStreetMap outside the district ${e}`); }
  if (o && (rest || BY_OSM.has(n) || !Array.isArray(p)) && !(BY_GEONAMES.has(n) && Array.isArray(p))) p = o;
  if (!Array.isArray(p) && rest) p = stateTown(as || n, state) || p;
  const filed = A.districts.find((x) => x.state === state && x.name === (district || state));
  /* `d`, the district it is listed under, is for the suite, which holds the point to it; the desk is not given it. A name found only in
     another district of its state carries none and is printed */
  const inside = Array.isArray(p) && inDistrict(filed, p[0], p[1]);
  if (Array.isArray(p) && !inside) strays.push(`${n} (${district})`);
  if (Array.isArray(p)) { names.push(inside ? { n, p, d: filed.id } : { n, p }); placedKeys.add(here); if (!rest) placedKeys.add(key); }
  else unresolved.push(`${n} (${district || state}${p === "ambiguous" ? ", more than one" : ""})`);
};
KUALA_LUMPUR.forEach((n) => take(n, "Kuala Lumpur", "Kuala Lumpur"));
for (const [district, list] of Object.entries(SELANGOR)) list.forEach((n) => take(n, "Selangor", district));
for (const [district, list] of Object.entries(PERAK)) list.forEach((n) => take(n, "Perak", district));
for (const [district, list] of Object.entries(MELAKA)) list.forEach((n) => take(n, "Malacca", district));
for (const [state, districts] of [...Object.entries(MORE), ...Object.entries(REST)]) for (const [district, list] of Object.entries(districts)) {
  if (!A.districts.some((d) => d.state === state && d.name === district)) { console.error(`  FAIL  ${district} is no district of ${state} in geo/areas.json`); process.exit(1); }
  list.forEach((n) => take(n, state, district, true));
}

const out = {
  what: "Locations to choose from at Add ID and Amend ID: his map of Kuala Lumpur's neighbourhoods, his list of Selangor's sub-districts, and the towns of every other state's districts, each placed from GeoNames, else OpenStreetMap, inside the district it was listed under.",
  sources: ["His map of Kuala Lumpur, shared 17 Sep 2026", "His list of Selangor's sub-districts, 17 Sep 2026", "The towns of Perak's and Melaka's districts, 13 Dec 2026, and of every other state's, 22 Dec 2026", `GeoNames, CC BY 4.0, MY.zip fetched ${FETCHED}`, `OpenStreetMap contributors, ODbL, by Overture Maps ${OSM.release}, for a name GeoNames lacks`],
  names,
  unresolved,
};
writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
console.log(`  ok    ${names.length} locations placed, ${unresolved.length} left off: ${unresolved.join(", ") || "none"}`);
if (apart.length) console.log(`  read  ${apart.length} the two sources put apart:\n        ${apart.join("\n        ")}`);
if (strays.length) console.log(`  read  ${strays.length} stand outside the district they are listed under: ${strays.join(", ")}`);
