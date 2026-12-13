"""ECI state and union territory codes as used on results.eci.gov.in.

Codes are those used on ECI's results sites from 2019 onwards. Jammu & Kashmir
was S09 before 2019 and is U08 since it became a union territory.
"""

STATE_CODES = {
    "S01": "Andhra Pradesh",
    "S02": "Arunachal Pradesh",
    "S03": "Assam",
    "S04": "Bihar",
    "S05": "Goa",
    "S06": "Gujarat",
    "S07": "Haryana",
    "S08": "Himachal Pradesh",
    "S09": "Jammu & Kashmir",
    "S10": "Karnataka",
    "S11": "Kerala",
    "S12": "Madhya Pradesh",
    "S13": "Maharashtra",
    "S14": "Manipur",
    "S15": "Meghalaya",
    "S16": "Mizoram",
    "S17": "Nagaland",
    "S18": "Odisha",
    "S19": "Punjab",
    "S20": "Rajasthan",
    "S21": "Sikkim",
    "S22": "Tamil Nadu",
    "S23": "Tripura",
    "S24": "Uttar Pradesh",
    "S25": "West Bengal",
    "S26": "Chhattisgarh",
    "S27": "Jharkhand",
    "S28": "Uttarakhand",
    "S29": "Telangana",
    "U01": "Andaman & Nicobar Islands",
    "U02": "Chandigarh",
    "U03": "Dadra & Nagar Haveli and Daman & Diu",
    "U05": "Delhi",
    "U06": "Lakshadweep",
    "U07": "Puducherry",
    "U08": "Jammu & Kashmir",
    "U09": "Ladakh",
}

NAME_TO_CODE = {}
for _code, _name in STATE_CODES.items():
    NAME_TO_CODE.setdefault(_name, _code)
NAME_TO_CODE["Jammu & Kashmir"] = "U08"


def slug(text):
    """Lower-case, hyphen-separated id fragment: 'Tamil Nadu' -> 'tamil-nadu'."""
    out = []
    for ch in text.lower():
        if ch.isalnum():
            out.append(ch)
        elif out and out[-1] != "-":
            out.append("-")
    return "".join(out).strip("-")
