from app.models import CategoryInfo

CATEGORIES: list[CategoryInfo] = [
    CategoryInfo(
        id="lord-shiva",
        name="Lord Shiva",
        slug="lord-shiva",
        query="Lord Shiva Hindu temple darshan aarti shorts",
        icon="flame",
        description="Sacred Shiva temples, Om Namah Shivaya, and Mahadev darshan",
        accent_color="#FF6B00",
        match_keywords=[
            "shiva", "shiv", "shivan", "sivan", "mahadev", "mahakal",
            "natarajar", "arunachaleswarar", "annamalaiyar", "brihadeeswarar",
            "சிவன்", "சிவபெருமான்", "அண்ணாமலையார்",
        ],
    ),
    CategoryInfo(
        id="lord-murugan",
        name="Lord Murugan",
        slug="lord-murugan",
        query="Lord Murugan Tamil temple darshan vel shorts",
        icon="sparkles",
        description="Palani, Tiruchendur, Swamimalai, and Arupadai Veedu Murugan reels",
        accent_color="#FF8C00",
        match_keywords=[
            "murugan", "muruga", "vel", "palani", "tiruchendur", "thiruchendur",
            "swamimalai", "thiruparankundram", "marudhamalai", "arupadai",
            "kanda", "skanda", "subramanya", "karthikeya", "shanmuga",
            "முருகன்", "முருகப்பெருமான்", "வேல்", "பழனி", "திருச்செந்தூர்",
        ],
    ),
    CategoryInfo(
        id="lord-ganesha",
        name="Lord Ganesha",
        slug="lord-ganesha",
        query="Lord Ganesha Vinayagar Tamil temple darshan shorts",
        icon="sun",
        description="Pillayarpatti, Rockfort Ucchi Pillaiyar, and Vinayagar temples",
        accent_color="#FF7722",
        match_keywords=[
            "ganesha", "ganesh", "vinayagar", "vinayaka", "pillaiyar",
            "pillayarpatti", "ganpati", "ganapathi", "vigneshwara",
            "விநாயகர்", "பிள்ளையார்", "கணபதி",
        ],
    ),
    CategoryInfo(
        id="lord-parvati",
        name="Lord Parvati",
        slug="lord-parvati",
        query="Parvati Amman Tamil Hindu temple darshan shorts",
        icon="flower",
        description="Meenakshi Amman, Kamakshi Amman, and Parvati Devi temples",
        accent_color="#E65100",
        match_keywords=[
            "parvati", "parvathi", "meenakshi", "kamakshi", "akilandeswari",
            "karpagambal", "shivakamasundari", "amman", "devi",
            "பார்வதி", "மீனாட்சி", "காமாட்சி", "அம்மன்",
        ],
    ),
    CategoryInfo(
        id="lord-shivan",
        name="Lord Shivan",
        slug="lord-shivan",
        query="Shivan Tamil temple Sivan kovil darshan shorts",
        icon="flame",
        description="Tamil Sivan kovil darshan, Thiruvannamalai, Chidambaram, Rameswaram",
        accent_color="#F97316",
        match_keywords=[
            "shivan", "sivan", "shiva", "shiv", "sivan kovil", "thiruvannamalai",
            "chidambaram", "rameswaram", "kapaleeshwarar", "ramanathaswamy",
            "சிவன்", "சிவபெருமான்", "தில்லை", "திருவண்ணாமலை",
        ],
    ),
    CategoryInfo(
        id="lord-karuppasamy",
        name="Lord Karuppasamy",
        slug="lord-karuppasamy",
        query="Karuppasamy Tamil temple darshan kovil shorts",
        icon="shield",
        description="Alagar Kovil Pathinettam Padi Karuppasamy and guardian temples",
        accent_color="#DC2626",
        match_keywords=[
            "karuppasamy", "karuppaswami", "karuppar", "karuppan",
            "sangili karuppan", "pathinettam padi", "alagar", "azhagar",
            "கருப்பசாமி", "கருப்பர்", "கருப்பண்ணசாமி",
        ],
    ),
    CategoryInfo(
        id="lord-ayyappan",
        name="Lord Ayyappan",
        slug="lord-ayyappan",
        query="Lord Ayyappan Sabarimala temple darshan shorts",
        icon="mountain",
        description="Sabarimala Ayyappan darshan, Harivarasanam, and temple reels",
        accent_color="#FB8C00",
        match_keywords=[
            "ayyappan", "ayyappa", "sabarimala", "sastha", "pamba",
            "ஐயப்பன்", "சபரிமலை",
        ],
    ),
    CategoryInfo(
        id="lord-perumal",
        name="Lord Perumal",
        slug="lord-perumal",
        query="Perumal Vishnu Tamil temple Srirangam Tirupati shorts",
        icon="disc",
        description="Srirangam Ranganathaswamy, Tirupati Balaji, and Perumal temples",
        accent_color="#1E88E5",
        match_keywords=[
            "perumal", "vishnu", "srirangam", "ranganatha", "ranganathaswamy",
            "tirupati", "balaji", "venkateswara", "govinda", "narayana",
            "பெருமாள்", "ரங்கநாதர்", "திருப்பதி",
        ],
    ),
    CategoryInfo(
        id="lord-anjaneyar",
        name="Lord Anjaneyar",
        slug="lord-anjaneyar",
        query="Anjaneyar Hanuman Tamil temple darshan shorts",
        icon="shield",
        description="Namakkal Anjaneyar, Suchindram, and Hanuman temple darshan",
        accent_color="#FF5722",
        match_keywords=[
            "anjaneyar", "anjaneya", "hanuman", "namakkal", "bajrangbali",
            "அனுமன்", "ஆஞ்சநேயர்", "நாமக்கல்",
        ],
    ),
    CategoryInfo(
        id="goddess-amman",
        name="Goddess Amman",
        slug="goddess-amman",
        query="Tamil Amman temple Samayapuram Mariamman darshan shorts",
        icon="star",
        description="Samayapuram Mariamman, Bannari Amman, and Kaliamman temples",
        accent_color="#D84315",
        match_keywords=[
            "amman", "mariamman", "samayapuram", "bannari", "kaliamman",
            "karumariamman", "muthumariamman", "durga", "kali", "bhavani",
            "அம்மன்", "மாரியம்மன்", "சமயபுரம்", "துர்க்கை",
        ],
    ),
    CategoryInfo(
        id="lord-ayyanar",
        name="Lord Ayyanar",
        slug="lord-ayyanar",
        query="Tamil Ayyanar Muniyandi temple kovil shorts",
        icon="landmark",
        description="Tamil village guardian temples — Ayyanar, Muneeswaran, Muniyandi",
        accent_color="#F59E0B",
        match_keywords=[
            "ayyanar", "aiyanar", "muniyandi", "muneeswaran", "munisamy",
            "madurai veeran", "sudali", "sudalai",
            "அய்யனார்", "முனியாண்டி", "முனீஸ்வரன்",
        ],
    ),
    CategoryInfo(
        id="temple-videos",
        name="Tamil Hindu Temples",
        slug="temple-videos",
        query="Tamil Hindu temple darshan gopuram kovil shorts",
        icon="temple",
        description="Ancient Tamil Nadu Hindu temples, gopurams, and sacred aarti",
        accent_color="#F5B700",
        match_keywords=[
            "temple", "kovil", "koil", "mandir", "darshan", "gopuram",
            "thanjavur", "madurai", "kanchipuram", "kumbakonam", "mylapore",
            "கோவில்", "தரிசனம்", "கோபுரம்",
        ],
    ),
]

CATEGORIES_BY_SLUG: dict[str, CategoryInfo] = {c.slug: c for c in CATEGORIES}
CATEGORIES_BY_NAME_LOWER: dict[str, CategoryInfo] = {c.name.lower(): c for c in CATEGORIES}

ALL_CATEGORY_KEYWORDS: tuple[str, ...] = tuple(
    kw for cat in CATEGORIES for kw in cat.match_keywords
)


def matches_category_keywords(
    title: str,
    description: str,
    channel_title: str,
    keywords: list[str] | tuple[str, ...],
) -> bool:
    """Strictly check that video metadata matches at least one keyword for the target category."""
    combined = f"{title} {description} {channel_title}".lower()
    return any(kw.lower() in combined for kw in keywords)


def resolve_category(identifier: str) -> CategoryInfo | None:
    """Resolve a category by slug, id, or case-insensitive name."""
    cleaned = identifier.strip().lower()
    if cleaned in CATEGORIES_BY_SLUG:
        return CATEGORIES_BY_SLUG[cleaned]
    if cleaned in CATEGORIES_BY_NAME_LOWER:
        return CATEGORIES_BY_NAME_LOWER[cleaned]
    slugified = cleaned.replace(" ", "-")
    return CATEGORIES_BY_SLUG.get(slugified)
