/* Generated from the countries table export (Downloads/countries (1).json).
   One row per jurisdiction: the ISO 3166 alpha-2 code (lower-cased, used as the
   route segment and map key), the display name, the VAT registration prefix
   (vat_number_prefix), EU membership (is_eu), and the currency_id foreign key.
   Currency is resolved to a code elsewhere (only id 2 = EUR is wired so far).
   Do not hand-edit — regenerate from the export if the table changes. */

export type CountryRow = {
  code: string;
  name: string;
  vatPrefix: string;
  euMember: boolean;
  currencyId: number | null;
};

export const ALL_COUNTRIES: CountryRow[] =
[
  {
    "code": "af",
    "name": "Afghanistan",
    "vatPrefix": "AF",
    "euMember": false,
    "currencyId": 1
  },
  {
    "code": "al",
    "name": "Albania",
    "vatPrefix": "AL",
    "euMember": false,
    "currencyId": 3
  },
  {
    "code": "dz",
    "name": "Algeria",
    "vatPrefix": "DZ",
    "euMember": false,
    "currencyId": 4
  },
  {
    "code": "as",
    "name": "American Samoa",
    "vatPrefix": "AS",
    "euMember": false,
    "currencyId": 5
  },
  {
    "code": "ad",
    "name": "Andorra",
    "vatPrefix": "AD",
    "euMember": false,
    "currencyId": 2
  },
  {
    "code": "ao",
    "name": "Angola",
    "vatPrefix": "AO",
    "euMember": false,
    "currencyId": 6
  },
  {
    "code": "ai",
    "name": "Anguilla",
    "vatPrefix": "AI",
    "euMember": false,
    "currencyId": 7
  },
  {
    "code": "aq",
    "name": "Antarctica",
    "vatPrefix": "AQ",
    "euMember": false,
    "currencyId": 8
  },
  {
    "code": "ag",
    "name": "Antigua and Barbuda",
    "vatPrefix": "AG",
    "euMember": false,
    "currencyId": 7
  },
  {
    "code": "ar",
    "name": "Argentina",
    "vatPrefix": "AR",
    "euMember": false,
    "currencyId": 10
  },
  {
    "code": "am",
    "name": "Armenia",
    "vatPrefix": "AM",
    "euMember": false,
    "currencyId": 11
  },
  {
    "code": "aw",
    "name": "Aruba",
    "vatPrefix": "AW",
    "euMember": false,
    "currencyId": 12
  },
  {
    "code": "au",
    "name": "Australia",
    "vatPrefix": "AU",
    "euMember": false,
    "currencyId": 8
  },
  {
    "code": "at",
    "name": "Austria",
    "vatPrefix": "AT",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "az",
    "name": "Azerbaijan",
    "vatPrefix": "AZ",
    "euMember": false,
    "currencyId": 13
  },
  {
    "code": "bs",
    "name": "Bahamas",
    "vatPrefix": "BS",
    "euMember": false,
    "currencyId": 14
  },
  {
    "code": "bh",
    "name": "Bahrain",
    "vatPrefix": "BH",
    "euMember": false,
    "currencyId": 15
  },
  {
    "code": "bd",
    "name": "Bangladesh",
    "vatPrefix": "BD",
    "euMember": false,
    "currencyId": 16
  },
  {
    "code": "bb",
    "name": "Barbados",
    "vatPrefix": "BB",
    "euMember": false,
    "currencyId": 17
  },
  {
    "code": "by",
    "name": "Belarus",
    "vatPrefix": "BY",
    "euMember": false,
    "currencyId": 18
  },
  {
    "code": "be",
    "name": "Belgium",
    "vatPrefix": "BE",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "bz",
    "name": "Belize",
    "vatPrefix": "BZ",
    "euMember": false,
    "currencyId": 20
  },
  {
    "code": "bj",
    "name": "Benin",
    "vatPrefix": "BJ",
    "euMember": false,
    "currencyId": 21
  },
  {
    "code": "bm",
    "name": "Bermuda",
    "vatPrefix": "BM",
    "euMember": false,
    "currencyId": 22
  },
  {
    "code": "bt",
    "name": "Bhutan",
    "vatPrefix": "BT",
    "euMember": false,
    "currencyId": 23
  },
  {
    "code": "bo",
    "name": "Bolivia, Plurinational State of",
    "vatPrefix": "BO",
    "euMember": false,
    "currencyId": 25
  },
  {
    "code": "bq",
    "name": "Bonaire, Sint Eustatius and Saba",
    "vatPrefix": "BQ",
    "euMember": false,
    "currencyId": 5
  },
  {
    "code": "ba",
    "name": "Bosnia and Herzegovina",
    "vatPrefix": "BA",
    "euMember": false,
    "currencyId": 26
  },
  {
    "code": "bw",
    "name": "Botswana",
    "vatPrefix": "BW",
    "euMember": false,
    "currencyId": 27
  },
  {
    "code": "bv",
    "name": "Bouvet Island",
    "vatPrefix": "BV",
    "euMember": false,
    "currencyId": 28
  },
  {
    "code": "br",
    "name": "Brazil",
    "vatPrefix": "BR",
    "euMember": false,
    "currencyId": 29
  },
  {
    "code": "io",
    "name": "British Indian Ocean Territory",
    "vatPrefix": "IO",
    "euMember": false,
    "currencyId": 5
  },
  {
    "code": "bn",
    "name": "Brunei Darussalam",
    "vatPrefix": "BN",
    "euMember": false,
    "currencyId": 30
  },
  {
    "code": "bg",
    "name": "Bulgaria",
    "vatPrefix": "BG",
    "euMember": true,
    "currencyId": 32
  },
  {
    "code": "bf",
    "name": "Burkina Faso",
    "vatPrefix": "BF",
    "euMember": false,
    "currencyId": 21
  },
  {
    "code": "bi",
    "name": "Burundi",
    "vatPrefix": "BI",
    "euMember": false,
    "currencyId": 33
  },
  {
    "code": "cv",
    "name": "Cabo Verde",
    "vatPrefix": "CV",
    "euMember": false,
    "currencyId": 37
  },
  {
    "code": "kh",
    "name": "Cambodia",
    "vatPrefix": "KH",
    "euMember": false,
    "currencyId": 34
  },
  {
    "code": "cm",
    "name": "Cameroon",
    "vatPrefix": "CM",
    "euMember": false,
    "currencyId": 35
  },
  {
    "code": "ca",
    "name": "Canada",
    "vatPrefix": "CA",
    "euMember": false,
    "currencyId": 36
  },
  {
    "code": "ic",
    "name": "Canary Islands",
    "vatPrefix": "IC",
    "euMember": false,
    "currencyId": 2
  },
  {
    "code": "ky",
    "name": "Cayman Islands",
    "vatPrefix": "KY",
    "euMember": false,
    "currencyId": 38
  },
  {
    "code": "cf",
    "name": "Central African Republic",
    "vatPrefix": "CF",
    "euMember": false,
    "currencyId": 35
  },
  {
    "code": "xc",
    "name": "Ceuta",
    "vatPrefix": "XC",
    "euMember": false,
    "currencyId": 2
  },
  {
    "code": "td",
    "name": "Chad",
    "vatPrefix": "TD",
    "euMember": false,
    "currencyId": 35
  },
  {
    "code": "cl",
    "name": "Chile",
    "vatPrefix": "CL",
    "euMember": false,
    "currencyId": 39
  },
  {
    "code": "cn",
    "name": "China",
    "vatPrefix": "CN",
    "euMember": false,
    "currencyId": 40
  },
  {
    "code": "cx",
    "name": "Christmas Island",
    "vatPrefix": "CX",
    "euMember": false,
    "currencyId": 8
  },
  {
    "code": "cc",
    "name": "Cocos (Keeling) Islands",
    "vatPrefix": "CC",
    "euMember": false,
    "currencyId": 8
  },
  {
    "code": "co",
    "name": "Colombia",
    "vatPrefix": "CO",
    "euMember": false,
    "currencyId": 41
  },
  {
    "code": "km",
    "name": "Comoros",
    "vatPrefix": "KM",
    "euMember": false,
    "currencyId": 42
  },
  {
    "code": "cg",
    "name": "Congo",
    "vatPrefix": "CG",
    "euMember": false,
    "currencyId": 35
  },
  {
    "code": "cd",
    "name": "Congo (Democratic Republic of the)",
    "vatPrefix": "CD",
    "euMember": false,
    "currencyId": 43
  },
  {
    "code": "ck",
    "name": "Cook Islands",
    "vatPrefix": "CK",
    "euMember": false,
    "currencyId": 44
  },
  {
    "code": "cr",
    "name": "Costa Rica",
    "vatPrefix": "CR",
    "euMember": false,
    "currencyId": 46
  },
  {
    "code": "qu",
    "name": "Countries and territories not specified",
    "vatPrefix": "QU",
    "euMember": false,
    "currencyId": null
  },
  {
    "code": "qx",
    "name": "Countries and territories not specified for commercial or military reasons",
    "vatPrefix": "QX",
    "euMember": false,
    "currencyId": null
  },
  {
    "code": "qz",
    "name": "Countries and territories not specified for commercial or military reasons in the framework of extra-Union trade",
    "vatPrefix": "QZ",
    "euMember": false,
    "currencyId": null
  },
  {
    "code": "qy",
    "name": "Countries and territories not specified for commercial or military reasons in the framework of intra-Union trade",
    "vatPrefix": "QY",
    "euMember": false,
    "currencyId": null
  },
  {
    "code": "qw",
    "name": "Countries and territories not specified within the framework of extra-Union trade",
    "vatPrefix": "QW",
    "euMember": false,
    "currencyId": null
  },
  {
    "code": "qv",
    "name": "Countries and territories not specified within the framework of intra-Union trade",
    "vatPrefix": "QV",
    "euMember": false,
    "currencyId": null
  },
  {
    "code": "hr",
    "name": "Croatia",
    "vatPrefix": "HR",
    "euMember": true,
    "currencyId": 47
  },
  {
    "code": "cu",
    "name": "Cuba",
    "vatPrefix": "CU",
    "euMember": false,
    "currencyId": 48
  },
  {
    "code": "cw",
    "name": "Curaçao",
    "vatPrefix": "CW",
    "euMember": false,
    "currencyId": 50
  },
  {
    "code": "cy",
    "name": "Cyprus",
    "vatPrefix": "CY",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "cz",
    "name": "Czech Republic",
    "vatPrefix": "CZ",
    "euMember": true,
    "currencyId": 51
  },
  {
    "code": "ci",
    "name": "Côte d'Ivoire",
    "vatPrefix": "CI",
    "euMember": false,
    "currencyId": 21
  },
  {
    "code": "dk",
    "name": "Denmark",
    "vatPrefix": "DK",
    "euMember": true,
    "currencyId": 52
  },
  {
    "code": "dj",
    "name": "Djibouti",
    "vatPrefix": "DJ",
    "euMember": false,
    "currencyId": 53
  },
  {
    "code": "dm",
    "name": "Dominica",
    "vatPrefix": "DM",
    "euMember": false,
    "currencyId": 7
  },
  {
    "code": "do",
    "name": "Dominican Republic",
    "vatPrefix": "DO",
    "euMember": false,
    "currencyId": 54
  },
  {
    "code": "ec",
    "name": "Ecuador",
    "vatPrefix": "EC",
    "euMember": false,
    "currencyId": 5
  },
  {
    "code": "eg",
    "name": "Egypt",
    "vatPrefix": "EG",
    "euMember": false,
    "currencyId": 55
  },
  {
    "code": "sv",
    "name": "El Salvador",
    "vatPrefix": "SV",
    "euMember": false,
    "currencyId": 5
  },
  {
    "code": "gq",
    "name": "Equatorial Guinea",
    "vatPrefix": "GQ",
    "euMember": false,
    "currencyId": 35
  },
  {
    "code": "er",
    "name": "Eritrea",
    "vatPrefix": "ER",
    "euMember": false,
    "currencyId": 56
  },
  {
    "code": "ee",
    "name": "Estonia",
    "vatPrefix": "EE",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "et",
    "name": "Ethiopia",
    "vatPrefix": "ET",
    "euMember": false,
    "currencyId": 57
  },
  {
    "code": "eu",
    "name": "European Union",
    "vatPrefix": "EU",
    "euMember": false,
    "currencyId": null
  },
  {
    "code": "fk",
    "name": "Falkland Islands (Malvinas)",
    "vatPrefix": "FK",
    "euMember": false,
    "currencyId": 58
  },
  {
    "code": "fo",
    "name": "Faroe Islands",
    "vatPrefix": "FO",
    "euMember": false,
    "currencyId": 52
  },
  {
    "code": "fj",
    "name": "Fiji",
    "vatPrefix": "FJ",
    "euMember": false,
    "currencyId": 59
  },
  {
    "code": "fi",
    "name": "Finland",
    "vatPrefix": "FI",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "fr",
    "name": "France",
    "vatPrefix": "FR",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "gf",
    "name": "French Guiana",
    "vatPrefix": "GF",
    "euMember": false,
    "currencyId": 2
  },
  {
    "code": "pf",
    "name": "French Polynesia",
    "vatPrefix": "PF",
    "euMember": false,
    "currencyId": 60
  },
  {
    "code": "tf",
    "name": "French Southern Territories",
    "vatPrefix": "TF",
    "euMember": false,
    "currencyId": 2
  },
  {
    "code": "ga",
    "name": "Gabon",
    "vatPrefix": "GA",
    "euMember": false,
    "currencyId": 35
  },
  {
    "code": "gm",
    "name": "Gambia",
    "vatPrefix": "GM",
    "euMember": false,
    "currencyId": 61
  },
  {
    "code": "ge",
    "name": "Georgia",
    "vatPrefix": "GE",
    "euMember": false,
    "currencyId": 62
  },
  {
    "code": "de",
    "name": "Germany",
    "vatPrefix": "DE",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "gh",
    "name": "Ghana",
    "vatPrefix": "GH",
    "euMember": false,
    "currencyId": 63
  },
  {
    "code": "gi",
    "name": "Gibraltar",
    "vatPrefix": "GI",
    "euMember": false,
    "currencyId": 64
  },
  {
    "code": "gr",
    "name": "Greece",
    "vatPrefix": "EL",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "gl",
    "name": "Greenland",
    "vatPrefix": "GL",
    "euMember": false,
    "currencyId": 52
  },
  {
    "code": "gd",
    "name": "Grenada",
    "vatPrefix": "GD",
    "euMember": false,
    "currencyId": 7
  },
  {
    "code": "gp",
    "name": "Guadeloupe",
    "vatPrefix": "GP",
    "euMember": false,
    "currencyId": 2
  },
  {
    "code": "gu",
    "name": "Guam",
    "vatPrefix": "GU",
    "euMember": false,
    "currencyId": 5
  },
  {
    "code": "gt",
    "name": "Guatemala",
    "vatPrefix": "GT",
    "euMember": false,
    "currencyId": 65
  },
  {
    "code": "gg",
    "name": "Guernsey",
    "vatPrefix": "GG",
    "euMember": false,
    "currencyId": 9
  },
  {
    "code": "gn",
    "name": "Guinea",
    "vatPrefix": "GN",
    "euMember": false,
    "currencyId": 66
  },
  {
    "code": "gw",
    "name": "Guinea-Bissau",
    "vatPrefix": "GW",
    "euMember": false,
    "currencyId": 21
  },
  {
    "code": "gy",
    "name": "Guyana",
    "vatPrefix": "GY",
    "euMember": false,
    "currencyId": 67
  },
  {
    "code": "ht",
    "name": "Haiti",
    "vatPrefix": "HT",
    "euMember": false,
    "currencyId": 68
  },
  {
    "code": "hm",
    "name": "Heard Island and McDonald Islands",
    "vatPrefix": "HM",
    "euMember": false,
    "currencyId": 8
  },
  {
    "code": "qp",
    "name": "High seas",
    "vatPrefix": "QP",
    "euMember": false,
    "currencyId": null
  },
  {
    "code": "va",
    "name": "Holy See",
    "vatPrefix": "VA",
    "euMember": false,
    "currencyId": 2
  },
  {
    "code": "hn",
    "name": "Honduras",
    "vatPrefix": "HN",
    "euMember": false,
    "currencyId": 69
  },
  {
    "code": "hk",
    "name": "Hong Kong",
    "vatPrefix": "HK",
    "euMember": false,
    "currencyId": 70
  },
  {
    "code": "hu",
    "name": "Hungary",
    "vatPrefix": "HU",
    "euMember": true,
    "currencyId": 71
  },
  {
    "code": "is",
    "name": "Iceland",
    "vatPrefix": "IS",
    "euMember": false,
    "currencyId": 72
  },
  {
    "code": "in",
    "name": "India",
    "vatPrefix": "IN",
    "euMember": false,
    "currencyId": 24
  },
  {
    "code": "id",
    "name": "Indonesia",
    "vatPrefix": "ID",
    "euMember": false,
    "currencyId": 73
  },
  {
    "code": "ir",
    "name": "Iran (Islamic Republic of)",
    "vatPrefix": "IR",
    "euMember": false,
    "currencyId": 74
  },
  {
    "code": "iq",
    "name": "Iraq",
    "vatPrefix": "IQ",
    "euMember": false,
    "currencyId": 75
  },
  {
    "code": "ie",
    "name": "Ireland",
    "vatPrefix": "IE",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "im",
    "name": "Isle of Man",
    "vatPrefix": "IM",
    "euMember": false,
    "currencyId": 9
  },
  {
    "code": "il",
    "name": "Israel",
    "vatPrefix": "IL",
    "euMember": false,
    "currencyId": 77
  },
  {
    "code": "it",
    "name": "Italy",
    "vatPrefix": "IT",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "jm",
    "name": "Jamaica",
    "vatPrefix": "JM",
    "euMember": false,
    "currencyId": 78
  },
  {
    "code": "jp",
    "name": "Japan",
    "vatPrefix": "JP",
    "euMember": false,
    "currencyId": 79
  },
  {
    "code": "je",
    "name": "Jersey",
    "vatPrefix": "JE",
    "euMember": false,
    "currencyId": 9
  },
  {
    "code": "jo",
    "name": "Jordan",
    "vatPrefix": "JO",
    "euMember": false,
    "currencyId": 81
  },
  {
    "code": "kz",
    "name": "Kazakhstan",
    "vatPrefix": "KZ",
    "euMember": false,
    "currencyId": 82
  },
  {
    "code": "ke",
    "name": "Kenya",
    "vatPrefix": "KE",
    "euMember": false,
    "currencyId": 83
  },
  {
    "code": "ki",
    "name": "Kiribati",
    "vatPrefix": "KI",
    "euMember": false,
    "currencyId": 8
  },
  {
    "code": "kp",
    "name": "Korea (Democratic People's Republic of)",
    "vatPrefix": "KP",
    "euMember": false,
    "currencyId": 111
  },
  {
    "code": "kw",
    "name": "Kuwait",
    "vatPrefix": "KW",
    "euMember": false,
    "currencyId": 84
  },
  {
    "code": "kg",
    "name": "Kyrgyzstan",
    "vatPrefix": "KG",
    "euMember": false,
    "currencyId": 85
  },
  {
    "code": "la",
    "name": "Lao People's Democratic Republic",
    "vatPrefix": "LA",
    "euMember": false,
    "currencyId": 86
  },
  {
    "code": "lv",
    "name": "Latvia",
    "vatPrefix": "LV",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "lb",
    "name": "Lebanon",
    "vatPrefix": "LB",
    "euMember": false,
    "currencyId": 87
  },
  {
    "code": "ls",
    "name": "Lesotho",
    "vatPrefix": "LS",
    "euMember": false,
    "currencyId": 88
  },
  {
    "code": "lr",
    "name": "Liberia",
    "vatPrefix": "LR",
    "euMember": false,
    "currencyId": 90
  },
  {
    "code": "ly",
    "name": "Libya",
    "vatPrefix": "LY",
    "euMember": false,
    "currencyId": 91
  },
  {
    "code": "li",
    "name": "Liechtenstein",
    "vatPrefix": "LI",
    "euMember": false,
    "currencyId": 92
  },
  {
    "code": "lt",
    "name": "Lithuania",
    "vatPrefix": "LT",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "lu",
    "name": "Luxembourg",
    "vatPrefix": "LU",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "mo",
    "name": "Macao",
    "vatPrefix": "MO",
    "euMember": false,
    "currencyId": 93
  },
  {
    "code": "mk",
    "name": "Macedonia",
    "vatPrefix": "MK",
    "euMember": false,
    "currencyId": 94
  },
  {
    "code": "mg",
    "name": "Madagascar",
    "vatPrefix": "MG",
    "euMember": false,
    "currencyId": 95
  },
  {
    "code": "mw",
    "name": "Malawi",
    "vatPrefix": "MW",
    "euMember": false,
    "currencyId": 96
  },
  {
    "code": "my",
    "name": "Malaysia",
    "vatPrefix": "MY",
    "euMember": false,
    "currencyId": 97
  },
  {
    "code": "mv",
    "name": "Maldives",
    "vatPrefix": "MV",
    "euMember": false,
    "currencyId": 98
  },
  {
    "code": "ml",
    "name": "Mali",
    "vatPrefix": "ML",
    "euMember": false,
    "currencyId": 21
  },
  {
    "code": "mt",
    "name": "Malta",
    "vatPrefix": "MT",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "mh",
    "name": "Marshall Islands",
    "vatPrefix": "MH",
    "euMember": false,
    "currencyId": 5
  },
  {
    "code": "mq",
    "name": "Martinique",
    "vatPrefix": "MQ",
    "euMember": false,
    "currencyId": 2
  },
  {
    "code": "mr",
    "name": "Mauritania",
    "vatPrefix": "MR",
    "euMember": false,
    "currencyId": 99
  },
  {
    "code": "mu",
    "name": "Mauritius",
    "vatPrefix": "MU",
    "euMember": false,
    "currencyId": 100
  },
  {
    "code": "yt",
    "name": "Mayotte",
    "vatPrefix": "YT",
    "euMember": false,
    "currencyId": 2
  },
  {
    "code": "xl",
    "name": "Melilla",
    "vatPrefix": "XL",
    "euMember": false,
    "currencyId": 2
  },
  {
    "code": "mx",
    "name": "Mexico",
    "vatPrefix": "MX",
    "euMember": false,
    "currencyId": 101
  },
  {
    "code": "fm",
    "name": "Micronesia (Federated States of)",
    "vatPrefix": "FM",
    "euMember": false,
    "currencyId": 5
  },
  {
    "code": "md",
    "name": "Moldova",
    "vatPrefix": "MD",
    "euMember": false,
    "currencyId": 102
  },
  {
    "code": "mc",
    "name": "Monaco",
    "vatPrefix": "MC",
    "euMember": false,
    "currencyId": 2
  },
  {
    "code": "mn",
    "name": "Mongolia",
    "vatPrefix": "MN",
    "euMember": false,
    "currencyId": 103
  },
  {
    "code": "me",
    "name": "Montenegro",
    "vatPrefix": "ME",
    "euMember": false,
    "currencyId": 2
  },
  {
    "code": "ms",
    "name": "Montserrat",
    "vatPrefix": "MS",
    "euMember": false,
    "currencyId": 7
  },
  {
    "code": "ma",
    "name": "Morocco",
    "vatPrefix": "MA",
    "euMember": false,
    "currencyId": 104
  },
  {
    "code": "mz",
    "name": "Mozambique",
    "vatPrefix": "MZ",
    "euMember": false,
    "currencyId": 105
  },
  {
    "code": "mm",
    "name": "Myanmar",
    "vatPrefix": "MM",
    "euMember": false,
    "currencyId": 106
  },
  {
    "code": "na",
    "name": "Namibia",
    "vatPrefix": "NA",
    "euMember": false,
    "currencyId": 107
  },
  {
    "code": "nr",
    "name": "Nauru",
    "vatPrefix": "NR",
    "euMember": false,
    "currencyId": 8
  },
  {
    "code": "np",
    "name": "Nepal",
    "vatPrefix": "NP",
    "euMember": false,
    "currencyId": 108
  },
  {
    "code": "nl",
    "name": "Netherlands",
    "vatPrefix": "NL",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "nc",
    "name": "New Caledonia",
    "vatPrefix": "NC",
    "euMember": false,
    "currencyId": 60
  },
  {
    "code": "nz",
    "name": "New Zealand",
    "vatPrefix": "NZ",
    "euMember": false,
    "currencyId": 44
  },
  {
    "code": "ni",
    "name": "Nicaragua",
    "vatPrefix": "NI",
    "euMember": false,
    "currencyId": 109
  },
  {
    "code": "ne",
    "name": "Niger",
    "vatPrefix": "NE",
    "euMember": false,
    "currencyId": 21
  },
  {
    "code": "ng",
    "name": "Nigeria",
    "vatPrefix": "NG",
    "euMember": false,
    "currencyId": 110
  },
  {
    "code": "nu",
    "name": "Niue",
    "vatPrefix": "NU",
    "euMember": false,
    "currencyId": 44
  },
  {
    "code": "nf",
    "name": "Norfolk Island",
    "vatPrefix": "NF",
    "euMember": false,
    "currencyId": 8
  },
  {
    "code": "mp",
    "name": "Northern Mariana Islands",
    "vatPrefix": "MP",
    "euMember": false,
    "currencyId": 5
  },
  {
    "code": "no",
    "name": "Norway",
    "vatPrefix": "NO",
    "euMember": false,
    "currencyId": 28
  },
  {
    "code": "om",
    "name": "Oman",
    "vatPrefix": "OM",
    "euMember": false,
    "currencyId": 112
  },
  {
    "code": "pk",
    "name": "Pakistan",
    "vatPrefix": "PK",
    "euMember": false,
    "currencyId": 113
  },
  {
    "code": "pw",
    "name": "Palau",
    "vatPrefix": "PW",
    "euMember": false,
    "currencyId": 5
  },
  {
    "code": "ps",
    "name": "Palestine, State of",
    "vatPrefix": "PS",
    "euMember": false,
    "currencyId": 77
  },
  {
    "code": "pa",
    "name": "Panama",
    "vatPrefix": "PA",
    "euMember": false,
    "currencyId": 114
  },
  {
    "code": "pg",
    "name": "Papua New Guinea",
    "vatPrefix": "PG",
    "euMember": false,
    "currencyId": 115
  },
  {
    "code": "py",
    "name": "Paraguay",
    "vatPrefix": "PY",
    "euMember": false,
    "currencyId": 116
  },
  {
    "code": "pe",
    "name": "Peru",
    "vatPrefix": "PE",
    "euMember": false,
    "currencyId": 117
  },
  {
    "code": "ph",
    "name": "Philippines",
    "vatPrefix": "PH",
    "euMember": false,
    "currencyId": 118
  },
  {
    "code": "pn",
    "name": "Pitcairn",
    "vatPrefix": "PN",
    "euMember": false,
    "currencyId": 44
  },
  {
    "code": "pl",
    "name": "Poland",
    "vatPrefix": "PL",
    "euMember": true,
    "currencyId": 119
  },
  {
    "code": "pt",
    "name": "Portugal",
    "vatPrefix": "PT",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "pr",
    "name": "Puerto Rico",
    "vatPrefix": "PR",
    "euMember": false,
    "currencyId": 5
  },
  {
    "code": "qa",
    "name": "Qatar",
    "vatPrefix": "QA",
    "euMember": false,
    "currencyId": 120
  },
  {
    "code": "xk",
    "name": "Republic of Kosovo",
    "vatPrefix": "XK",
    "euMember": false,
    "currencyId": 2
  },
  {
    "code": "ro",
    "name": "Romania",
    "vatPrefix": "RO",
    "euMember": true,
    "currencyId": 121
  },
  {
    "code": "ru",
    "name": "Russia",
    "vatPrefix": "RU",
    "euMember": false,
    "currencyId": 122
  },
  {
    "code": "rw",
    "name": "Rwanda",
    "vatPrefix": "RW",
    "euMember": false,
    "currencyId": 123
  },
  {
    "code": "re",
    "name": "Réunion",
    "vatPrefix": "RE",
    "euMember": false,
    "currencyId": 2
  },
  {
    "code": "bl",
    "name": "Saint Barthélemy",
    "vatPrefix": "BL",
    "euMember": false,
    "currencyId": 2
  },
  {
    "code": "sh",
    "name": "Saint Helena, Ascension and Tristan da Cunha",
    "vatPrefix": "SH",
    "euMember": false,
    "currencyId": 124
  },
  {
    "code": "kn",
    "name": "Saint Kitts and Nevis",
    "vatPrefix": "KN",
    "euMember": false,
    "currencyId": 7
  },
  {
    "code": "lc",
    "name": "Saint Lucia",
    "vatPrefix": "LC",
    "euMember": false,
    "currencyId": 7
  },
  {
    "code": "mf",
    "name": "Saint Martin (French part)",
    "vatPrefix": "MF",
    "euMember": false,
    "currencyId": 2
  },
  {
    "code": "pm",
    "name": "Saint Pierre and Miquelon",
    "vatPrefix": "PM",
    "euMember": false,
    "currencyId": 2
  },
  {
    "code": "vc",
    "name": "Saint Vincent and the Grenadines",
    "vatPrefix": "VC",
    "euMember": false,
    "currencyId": 7
  },
  {
    "code": "ws",
    "name": "Samoa",
    "vatPrefix": "WS",
    "euMember": false,
    "currencyId": 125
  },
  {
    "code": "sm",
    "name": "San Marino",
    "vatPrefix": "SM",
    "euMember": false,
    "currencyId": 2
  },
  {
    "code": "st",
    "name": "Sao Tome and Principe",
    "vatPrefix": "ST",
    "euMember": false,
    "currencyId": 126
  },
  {
    "code": "sa",
    "name": "Saudi Arabia",
    "vatPrefix": "SA",
    "euMember": false,
    "currencyId": 127
  },
  {
    "code": "sn",
    "name": "Senegal",
    "vatPrefix": "SN",
    "euMember": false,
    "currencyId": 21
  },
  {
    "code": "rs",
    "name": "Serbia",
    "vatPrefix": "RS",
    "euMember": false,
    "currencyId": 128
  },
  {
    "code": "xs",
    "name": "Serbia",
    "vatPrefix": "XS",
    "euMember": false,
    "currencyId": 128
  },
  {
    "code": "sc",
    "name": "Seychelles",
    "vatPrefix": "SC",
    "euMember": false,
    "currencyId": 129
  },
  {
    "code": "sl",
    "name": "Sierra Leone",
    "vatPrefix": "SL",
    "euMember": false,
    "currencyId": 130
  },
  {
    "code": "sg",
    "name": "Singapore",
    "vatPrefix": "SG",
    "euMember": false,
    "currencyId": 30
  },
  {
    "code": "sx",
    "name": "Sint Maarten (Dutch part)",
    "vatPrefix": "SX",
    "euMember": false,
    "currencyId": 50
  },
  {
    "code": "sk",
    "name": "Slovakia",
    "vatPrefix": "SK",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "si",
    "name": "Slovenia",
    "vatPrefix": "SI",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "sb",
    "name": "Solomon Islands",
    "vatPrefix": "SB",
    "euMember": false,
    "currencyId": 131
  },
  {
    "code": "so",
    "name": "Somalia",
    "vatPrefix": "SO",
    "euMember": false,
    "currencyId": 132
  },
  {
    "code": "za",
    "name": "South Africa",
    "vatPrefix": "ZA",
    "euMember": false,
    "currencyId": 89
  },
  {
    "code": "gs",
    "name": "South Georgia and the South Sandwich Islands",
    "vatPrefix": "GS",
    "euMember": false,
    "currencyId": 9
  },
  {
    "code": "kr",
    "name": "South Korea",
    "vatPrefix": "KR",
    "euMember": false,
    "currencyId": 133
  },
  {
    "code": "ss",
    "name": "South Sudan",
    "vatPrefix": "SS",
    "euMember": false,
    "currencyId": 134
  },
  {
    "code": "es",
    "name": "Spain",
    "vatPrefix": "ES",
    "euMember": true,
    "currencyId": 2
  },
  {
    "code": "lk",
    "name": "Sri Lanka",
    "vatPrefix": "LK",
    "euMember": false,
    "currencyId": 135
  },
  {
    "code": "qq",
    "name": "Stores and provisions",
    "vatPrefix": "QQ",
    "euMember": false,
    "currencyId": null
  },
  {
    "code": "qs",
    "name": "Stores and provisions within the framework of extra-Union trade",
    "vatPrefix": "QS",
    "euMember": false,
    "currencyId": null
  },
  {
    "code": "qr",
    "name": "Stores and provisions within the framework of intra-Union trade",
    "vatPrefix": "QR",
    "euMember": false,
    "currencyId": null
  },
  {
    "code": "sd",
    "name": "Sudan",
    "vatPrefix": "SD",
    "euMember": false,
    "currencyId": 136
  },
  {
    "code": "sr",
    "name": "Suriname",
    "vatPrefix": "SR",
    "euMember": false,
    "currencyId": 137
  },
  {
    "code": "sj",
    "name": "Svalbard and Jan Mayen",
    "vatPrefix": "SJ",
    "euMember": false,
    "currencyId": 28
  },
  {
    "code": "sz",
    "name": "Swaziland",
    "vatPrefix": "SZ",
    "euMember": false,
    "currencyId": 138
  },
  {
    "code": "se",
    "name": "Sweden",
    "vatPrefix": "SE",
    "euMember": true,
    "currencyId": 139
  },
  {
    "code": "ch",
    "name": "Switzerland",
    "vatPrefix": "CHE",
    "euMember": false,
    "currencyId": 92
  },
  {
    "code": "sy",
    "name": "Syrian Arab Republic",
    "vatPrefix": "SY",
    "euMember": false,
    "currencyId": 140
  },
  {
    "code": "tw",
    "name": "Taiwan",
    "vatPrefix": "TW",
    "euMember": false,
    "currencyId": 141
  },
  {
    "code": "tj",
    "name": "Tajikistan",
    "vatPrefix": "TJ",
    "euMember": false,
    "currencyId": 142
  },
  {
    "code": "tz",
    "name": "Tanzania, United Republic of",
    "vatPrefix": "TZ",
    "euMember": false,
    "currencyId": 143
  },
  {
    "code": "th",
    "name": "Thailand",
    "vatPrefix": "TH",
    "euMember": false,
    "currencyId": 144
  },
  {
    "code": "tl",
    "name": "Timor-Leste",
    "vatPrefix": "TL",
    "euMember": false,
    "currencyId": 5
  },
  {
    "code": "tg",
    "name": "Togo",
    "vatPrefix": "TG",
    "euMember": false,
    "currencyId": 21
  },
  {
    "code": "tk",
    "name": "Tokelau",
    "vatPrefix": "TK",
    "euMember": false,
    "currencyId": 44
  },
  {
    "code": "to",
    "name": "Tonga",
    "vatPrefix": "TO",
    "euMember": false,
    "currencyId": 145
  },
  {
    "code": "tt",
    "name": "Trinidad and Tobago",
    "vatPrefix": "TT",
    "euMember": false,
    "currencyId": 146
  },
  {
    "code": "tn",
    "name": "Tunisia",
    "vatPrefix": "TN",
    "euMember": false,
    "currencyId": 147
  },
  {
    "code": "tr",
    "name": "Turkey",
    "vatPrefix": "TR",
    "euMember": false,
    "currencyId": 148
  },
  {
    "code": "tm",
    "name": "Turkmenistan",
    "vatPrefix": "TM",
    "euMember": false,
    "currencyId": 149
  },
  {
    "code": "tc",
    "name": "Turks and Caicos Islands",
    "vatPrefix": "TC",
    "euMember": false,
    "currencyId": 5
  },
  {
    "code": "tv",
    "name": "Tuvalu",
    "vatPrefix": "TV",
    "euMember": false,
    "currencyId": 8
  },
  {
    "code": "ug",
    "name": "Uganda",
    "vatPrefix": "UG",
    "euMember": false,
    "currencyId": 151
  },
  {
    "code": "ua",
    "name": "Ukraine",
    "vatPrefix": "UA",
    "euMember": false,
    "currencyId": 152
  },
  {
    "code": "ae",
    "name": "United Arab Emirates",
    "vatPrefix": "AE",
    "euMember": false,
    "currencyId": 153
  },
  {
    "code": "gb",
    "name": "United Kingdom",
    "vatPrefix": "GB",
    "euMember": false,
    "currencyId": 9
  },
  {
    "code": "xi",
    "name": "United Kingdom (Northern Ireland)",
    "vatPrefix": "XI",
    "euMember": true,
    "currencyId": 9
  },
  {
    "code": "xu",
    "name": "United Kingdom (excluding Northern Ireland)",
    "vatPrefix": "XU",
    "euMember": false,
    "currencyId": 9
  },
  {
    "code": "um",
    "name": "United States Minor Outlying Islands",
    "vatPrefix": "UM",
    "euMember": false,
    "currencyId": 5
  },
  {
    "code": "us",
    "name": "United States of America",
    "vatPrefix": "US",
    "euMember": false,
    "currencyId": 5
  },
  {
    "code": "uy",
    "name": "Uruguay",
    "vatPrefix": "UY",
    "euMember": false,
    "currencyId": 154
  },
  {
    "code": "uz",
    "name": "Uzbekistan",
    "vatPrefix": "UZ",
    "euMember": false,
    "currencyId": 155
  },
  {
    "code": "vu",
    "name": "Vanuatu",
    "vatPrefix": "VU",
    "euMember": false,
    "currencyId": 156
  },
  {
    "code": "ve",
    "name": "Venezuela",
    "vatPrefix": "VE",
    "euMember": false,
    "currencyId": 157
  },
  {
    "code": "vn",
    "name": "VietNam",
    "vatPrefix": "VN",
    "euMember": false,
    "currencyId": 158
  },
  {
    "code": "vg",
    "name": "Virgin Islands (British)",
    "vatPrefix": "VG",
    "euMember": false,
    "currencyId": 5
  },
  {
    "code": "vi",
    "name": "Virgin Islands (U.S.)",
    "vatPrefix": "VI",
    "euMember": false,
    "currencyId": 5
  },
  {
    "code": "wf",
    "name": "Wallis and Futuna",
    "vatPrefix": "WF",
    "euMember": false,
    "currencyId": 60
  },
  {
    "code": "eh",
    "name": "Western Sahara",
    "vatPrefix": "EH",
    "euMember": false,
    "currencyId": 104
  },
  {
    "code": "ye",
    "name": "Yemen",
    "vatPrefix": "YE",
    "euMember": false,
    "currencyId": 159
  },
  {
    "code": "zm",
    "name": "Zambia",
    "vatPrefix": "ZM",
    "euMember": false,
    "currencyId": 160
  },
  {
    "code": "zw",
    "name": "Zimbabwe",
    "vatPrefix": "ZW",
    "euMember": false,
    "currencyId": 27
  },
  {
    "code": "ax",
    "name": "Åland Islands",
    "vatPrefix": "AX",
    "euMember": false,
    "currencyId": 2
  }
]
;
