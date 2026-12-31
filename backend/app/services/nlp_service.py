import logging
import re
from functools import lru_cache
from typing import Any

from app.core.config import get_settings
from app.services.catalog_service import normalize_name

logger = logging.getLogger(__name__)

PROFICIENCY_RANKS: dict[str, int] = {
    "beginner": 1,
    "intermediate": 2,
    "advanced": 3,
    "expert": 4,
}
RANK_TO_PROFICIENCY: dict[int, str] = {v: k for k, v in PROFICIENCY_RANKS.items()}

# Short generic words that need stricter matching to avoid false positives in prose.
AMBIGUOUS_SHORT_TERMS = {"go", "sh", "py", "np", "pd", "tf", "ml", "dl", "js", "ts"}

EXPERT_CUES = re.compile(r"\b(expert|architect|architected|lead|led|principal|mastery|deep expertise|5\+\s*years?|[6-9]\+?\s*years?|\d{2}\+?\s*years?)\b", re.IGNORECASE)
ADVANCED_CUES = re.compile(r"\b(advanced|strong|extensive|senior|proficient|production|optimized|scalable|[34]\+?\s*years?)\b", re.IGNORECASE)
BEGINNER_CUES = re.compile(r"\b(beginner|basic|basics|learning|familiar|exposure|introductory|coursework|student|fundamentals)\b", re.IGNORECASE)
YEARS_PATTERN = re.compile(r"\b(\d{1,2})\+?\s*(?:years?|yrs?)\b", re.IGNORECASE)

# Known certification patterns mapped to issuer, canonical skill, and proficiency tier.
CERTIFICATION_PATTERNS: list[dict[str, Any]] = [
    {
        "pattern": re.compile(r"\bAWS\s+Certified\s+Solutions\s+Architect(?:\s*[-–]\s*(Professional|Associate))?\b", re.IGNORECASE),
        "name": "AWS Certified Solutions Architect",
        "issuer": "Amazon Web Services",
        "skill_name": "AWS",
        "tier": "professional",
    },
    {
        "pattern": re.compile(r"\bAWS\s+Certified\s+(?:Developer|SysOps\s+Administrator|DevOps\s+Engineer|Data\s+Engineer)(?:\s*[-–]\s*(?:Associate|Professional))?\b", re.IGNORECASE),
        "name": None,  # Keep matched text verbatim
        "issuer": "Amazon Web Services",
        "skill_name": "AWS",
        "tier": "associate",
    },
    {
        "pattern": re.compile(r"\bAWS\s+Certified\s+Cloud\s+Practitioner\b", re.IGNORECASE),
        "name": "AWS Certified Cloud Practitioner",
        "issuer": "Amazon Web Services",
        "skill_name": "AWS",
        "tier": "foundational",
    },
    {
        "pattern": re.compile(r"\bMongoDB\s+(?:Certified\s+)?Associate\s+Developer\b", re.IGNORECASE),
        "name": "MongoDB Associate Developer",
        "issuer": "MongoDB",
        "skill_name": "MongoDB",
        "tier": "associate",
    },
    {
        "pattern": re.compile(r"\bMongoDB\s+Certified\s+Developer\b", re.IGNORECASE),
        "name": "MongoDB Certified Developer",
        "issuer": "MongoDB",
        "skill_name": "MongoDB",
        "tier": "associate",
    },
    {
        "pattern": re.compile(r"\bGitHub\s+Foundations\b", re.IGNORECASE),
        "name": "GitHub Foundations",
        "issuer": "GitHub",
        "skill_name": "Git",
        "tier": "foundational",
    },
    {
        "pattern": re.compile(r"\bGoogle\s+Cloud\s+(?:Certified\s+)?Associate\s+Cloud\s+Engineer\b", re.IGNORECASE),
        "name": "Google Cloud Associate Cloud Engineer",
        "issuer": "Google Cloud",
        "skill_name": "Google Cloud Platform",
        "tier": "associate",
    },
    {
        "pattern": re.compile(r"\bGoogle\s+Cloud\s+(?:Certified\s+)?Professional\s+[A-Za-z ]+(?:Engineer|Architect)\b", re.IGNORECASE),
        "name": None,
        "issuer": "Google Cloud",
        "skill_name": "Google Cloud Platform",
        "tier": "professional",
    },
    {
        "pattern": re.compile(r"\bMicrosoft\s+Certified:\s+Azure\s+Fundamentals(?:\s*\(AZ-900\))?\b|\bAzure\s+Fundamentals\b", re.IGNORECASE),
        "name": "Microsoft Azure Fundamentals",
        "issuer": "Microsoft",
        "skill_name": "Microsoft Azure",
        "tier": "foundational",
    },
    {
        "pattern": re.compile(r"\bCertified\s+Kubernetes\s+(?:Administrator|Application\s+Developer)\b|\b(?:CKA|CKAD)\b"),
        "name": None,
        "issuer": "CNCF",
        "skill_name": "Kubernetes",
        "tier": "associate",
    },
    {
        "pattern": re.compile(r"\bHashiCorp\s+Certified:\s*Terraform\s+Associate\b|\bTerraform\s+Associate\b", re.IGNORECASE),
        "name": "HashiCorp Terraform Associate",
        "issuer": "HashiCorp",
        "skill_name": "Terraform",
        "tier": "associate",
    },
    {
        "pattern": re.compile(r"\bOracle\s+Certified\s+(?:Associate|Professional)(?:\s*[-–,]?\s*Java[A-Za-z0-9 ]*)?\b", re.IGNORECASE),
        "name": None,
        "issuer": "Oracle",
        "skill_name": "Java",
        "tier": "associate",
    },
]

TIER_TO_MIN_RANK: dict[str, int] = {
    "foundational": 2,  # Practitioner/Foundations verifies working intermediate baseline (never beginner prep)
    "associate": 2,
    "professional": 3,
}

REQUIRED_HEADERS = (
    "requirements",
    "required skills",
    "must have",
    "qualifications",
    "minimum qualifications",
    "what you need",
    "who you are",
    "skills required",
    "essential skills",
)
PREFERRED_HEADERS = (
    "preferred",
    "preferred skills",
    "nice to have",
    "bonus",
    "plus",
    "good to have",
    "desired",
    "additional qualifications",
    "optional",
)


@lru_cache(maxsize=1)
def get_spacy_nlp():
    """Load the configured spaCy model lazily, falling back to blank English tokenizer if missing."""
    import spacy

    model_name = get_settings().spacy_model
    try:
        return spacy.load(model_name), model_name
    except OSError:
        logger.warning("spaCy model '%s' not installed; using blank 'en' pipeline.", model_name)
        return spacy.blank("en"), "spacy.blank(en)"


@lru_cache(maxsize=1)
def get_embedding_model():
    """Lazily load the Sentence Transformers model only when semantic matching is requested."""
    from sentence_transformers import SentenceTransformer

    model_name = get_settings().embedding_model
    return SentenceTransformer(model_name)


def _term_pattern(term: str) -> re.Pattern[str]:
    escaped = re.escape(term)
    # Allow flexible whitespace inside multi-word terms (handles PDF line wraps like "Data Structures &\nAlgorithms").
    escaped = re.sub(r"\\ ", r"\\s+", escaped)
    # Allow simple plural suffix for longer descriptive phrases (e.g., "code review" -> "code reviews").
    plural = "s?" if (" " in term and len(term) >= 8 and term[-1].isalpha() and not term.lower().endswith("s")) else ""
    left = r"(?<![A-Za-z0-9_])"
    right = r"(?![A-Za-z0-9_+#])"
    flags = 0 if term.lower() in AMBIGUOUS_SHORT_TERMS and len(term) <= 2 else re.IGNORECASE
    return re.compile(f"{left}{escaped}{plural}{right}", flags)


def _find_evidence_lines(text: str, pattern: re.Pattern[str], max_snippets: int = 3) -> tuple[int, list[str]]:
    count = 0
    snippets: list[str] = []
    # Check full text (with collapsed line breaks for wrapped multi-word phrases) for accurate count.
    for line in text.split("\n"):
        stripped = line.strip()
        if not stripped:
            continue
        matches = pattern.findall(stripped)
        if matches:
            count += len(matches)
            if len(snippets) < max_snippets and stripped[:220] not in snippets:
                snippets.append(stripped[:220])

    # Catch phrases wrapped across a newline boundary (e.g., "Data Structures &\nAlgorithms").
    collapsed = re.sub(r"[ \t]*\n[ \t]*", " ", text)
    collapsed_matches = pattern.findall(collapsed)
    if len(collapsed_matches) > count:
        extra = len(collapsed_matches) - count
        count = len(collapsed_matches)
        if extra > 0 and len(snippets) < max_snippets:
            for match in pattern.finditer(collapsed):
                start = max(0, match.start() - 40)
                end = min(len(collapsed), match.end() + 60)
                excerpt = collapsed[start:end].strip()[:220]
                if excerpt not in snippets:
                    snippets.append(excerpt)
                    if len(snippets) >= max_snippets:
                        break
    return count, snippets


def extract_certifications_from_text(text: str) -> list[dict[str, Any]]:
    """Extract recognized industry certifications from resume text."""
    if not text or not text.strip():
        return []

    collapsed = re.sub(r"[ \t]*\n[ \t]*", " ", text)
    found: dict[str, dict[str, Any]] = {}

    for spec in CERTIFICATION_PATTERNS:
        match = spec["pattern"].search(collapsed)
        if not match:
            continue
        matched_text = " ".join(match.group(0).split())
        name = spec["name"] or matched_text
        norm = normalize_name(name)
        tier = spec["tier"]
        if tier == "professional" and "associate" in matched_text.lower():
            tier = "associate"
        skill_name = spec["skill_name"]
        start = max(0, match.start() - 25)
        end = min(len(collapsed), match.end() + 45)
        evidence = collapsed[start:end].strip()[:200]
        if norm not in found:
            found[norm] = {
                "name": name,
                "normalized_name": norm,
                "issuer": spec["issuer"],
                "skill_name": skill_name,
                "skill_normalized_name": normalize_name(skill_name) if skill_name else None,
                "tier": tier,
                "evidence": evidence,
            }
    return list(found.values())


def _estimate_proficiency(
    *,
    occurrences: int,
    evidence: list[str],
    sections: dict[str, str] | None = None,
    normalized_name: str = "",
    cert_tier: str | None = None,
) -> tuple[str, int, str]:
    joined = " ".join(evidence)

    years_found = [int(y) for y in YEARS_PATTERN.findall(joined)]
    max_years = max(years_found) if years_found else 0

    in_experience = False
    if sections:
        exp_text = f"{sections.get('experience', '')}\n{sections.get('projects', '')}".lower()
        in_experience = bool(normalized_name and normalized_name in exp_text)

    if max_years >= 5 or EXPERT_CUES.search(joined):
        level, rank, rationale = "expert", 4, "Evidence indicates senior/expert experience or 5+ years of usage."
    elif max_years >= 3 or ADVANCED_CUES.search(joined) or (in_experience and occurrences >= 3):
        level, rank, rationale = "advanced", 3, "Evidence indicates strong production usage or 3+ years of experience."
    elif cert_tier and TIER_TO_MIN_RANK.get(cert_tier, 0) >= 3:
        level, rank, rationale = "advanced", 3, "Backed by a professional-level industry certification."
    elif cert_tier or max_years >= 1 or in_experience or occurrences >= 2:
        if cert_tier:
            level, rank, rationale = "intermediate", 2, f"Verified by a {cert_tier}-level certification on resume."
        elif BEGINNER_CUES.search(joined) and occurrences < 2:
            level, rank, rationale = "beginner", 1, "Evidence indicates introductory or foundational familiarity."
        else:
            level, rank, rationale = "intermediate", 2, "Evidence shows applied usage across resume sections or multiple mentions."
    elif BEGINNER_CUES.search(joined):
        level, rank, rationale = "beginner", 1, "Evidence indicates introductory or foundational familiarity."
    else:
        level, rank, rationale = "beginner", 1, "Listed briefly without strong project or production context."

    if cert_tier:
        min_rank = TIER_TO_MIN_RANK.get(cert_tier, 2)
        if rank < min_rank:
            rank = min_rank
            level = RANK_TO_PROFICIENCY[rank]
            rationale = f"Verified by a {cert_tier}-level certification on resume."
    return level, rank, rationale


def _semantic_match_missing(
    text: str,
    unmatched_skills: list[dict[str, Any]],
    threshold: float = 0.72,
) -> list[dict[str, Any]]:
    """Use Sentence Transformers cosine similarity to catch phrased skills missed by exact/alias rules."""
    if not unmatched_skills or not text.strip():
        return []

    phrases = [line.strip()[:200] for line in text.split("\n") if 4 <= len(line.strip()) <= 200]
    if not phrases:
        return []

    try:
        import numpy as np

        model = get_embedding_model()
        skill_texts = [s["name"] for s in unmatched_skills]
        phrase_embs = model.encode(phrases[:80], normalize_embeddings=True)
        skill_embs = model.encode(skill_texts, normalize_embeddings=True)
        sim_matrix = np.matmul(skill_embs, phrase_embs.T)
    except Exception as exc:
        logger.warning("Semantic matching skipped (%s).", exc.__class__.__name__)
        return []

    matches: list[dict[str, Any]] = []
    for s_idx, skill in enumerate(unmatched_skills):
        best_p_idx = int(sim_matrix[s_idx].argmax())
        best_score = float(sim_matrix[s_idx][best_p_idx])
        if best_score >= threshold:
            snippet = phrases[best_p_idx]
            level, rank, _ = _estimate_proficiency(
                occurrences=1,
                evidence=[snippet],
                normalized_name=skill["normalized_name"],
            )
            matches.append(
                {
                    "skill_name": skill["name"],
                    "normalized_name": skill["normalized_name"],
                    "category": skill["category"],
                    "match_type": "semantic",
                    "confidence": round(min(best_score, 0.99), 3),
                    "occurrences": 1,
                    "proficiency_level": level,
                    "proficiency_score": rank,
                    "proficiency_rationale": f"Semantic match (cosine {best_score:.2f}) to extracted phrase.",
                    "evidence": [snippet],
                    "source": "text",
                    "sources": ["text"],
                }
            )
    return matches


def extract_skills_from_text(
    text: str,
    catalog_skills: list[dict[str, Any]],
    *,
    sections: dict[str, str] | None = None,
    source: str = "text",
    use_semantic: bool = False,
    certifications: list[dict[str, Any]] | None = None,
) -> tuple[list[dict[str, Any]], str]:
    """Extract strictly evidence-backed skills matching the canonical catalog."""
    _, nlp_engine = get_spacy_nlp()
    if not text or not text.strip():
        return [], nlp_engine

    # Map recognized certification tiers by canonical skill name.
    cert_tier_by_skill: dict[str, str] = {}
    cert_evidence_by_skill: dict[str, str] = {}
    tier_order = {"foundational": 1, "associate": 2, "professional": 3}
    for cert in certifications or []:
        sn = cert.get("skill_normalized_name")
        if not sn:
            continue
        prev = cert_tier_by_skill.get(sn)
        if prev is None or tier_order.get(cert["tier"], 0) > tier_order.get(prev, 0):
            cert_tier_by_skill[sn] = cert["tier"]
            cert_evidence_by_skill[sn] = f"Certification: {cert['name']}"

    extracted: list[dict[str, Any]] = []
    unmatched: list[dict[str, Any]] = []

    for skill in catalog_skills:
        norm = skill["normalized_name"]
        name_term = skill["name"]
        if norm in AMBIGUOUS_SHORT_TERMS and len(norm) <= 2:
            name_pattern = re.compile(rf"(?<![A-Za-z0-9_]){re.escape(name_term)}(?![A-Za-z0-9_+#])")
        else:
            name_pattern = _term_pattern(name_term)

        count, evidence = _find_evidence_lines(text, name_pattern)
        match_type = "exact" if count > 0 else "alias"
        confidence = 1.0 if count > 0 else 0.95

        # Always check aliases too so abbreviations like "DSA" add occurrences & evidence
        # alongside canonical mentions like "Data Structures & Algorithms".
        for alias in skill.get("aliases", []):
            alias_clean = alias.strip()
            if not alias_clean:
                continue
            if alias_clean.lower() in AMBIGUOUS_SHORT_TERMS and len(alias_clean) <= 2:
                alias_pattern = re.compile(
                    rf"(?<![A-Za-z0-9_]){re.escape(alias_clean.upper())}(?![A-Za-z0-9_+#])"
                )
            else:
                alias_pattern = _term_pattern(alias_clean)
            a_count, a_evidence = _find_evidence_lines(text, alias_pattern)
            if a_count > 0:
                if count == 0:
                    match_type = "alias"
                    confidence = 0.95
                count += a_count
                for snippet in a_evidence:
                    if snippet not in evidence and len(evidence) < 4:
                        evidence.append(snippet)

        cert_tier = cert_tier_by_skill.get(norm)
        if cert_tier and count == 0:
            count = 1
            match_type = "exact"
            confidence = 1.0
        if cert_tier and cert_evidence_by_skill[norm] not in evidence:
            evidence.insert(0, cert_evidence_by_skill[norm])

        if count > 0:
            level, rank, rationale = _estimate_proficiency(
                occurrences=count,
                evidence=evidence,
                sections=sections,
                normalized_name=norm,
                cert_tier=cert_tier,
            )
            extracted.append(
                {
                    "skill_name": skill["name"],
                    "normalized_name": norm,
                    "category": skill["category"],
                    "match_type": match_type,
                    "confidence": confidence,
                    "occurrences": count,
                    "proficiency_level": level,
                    "proficiency_score": rank,
                    "proficiency_rationale": rationale,
                    "evidence": evidence[:4],
                    "source": source,
                    "sources": [source],
                }
            )
        else:
            unmatched.append(skill)

    if use_semantic and unmatched:
        sem_matches = _semantic_match_missing(text, unmatched)
        for item in sem_matches:
            item["source"] = source
            item["sources"] = [source]
            extracted.append(item)

    extracted.sort(key=lambda item: (-item["confidence"], -item["occurrences"], item["skill_name"].lower()))
    return extracted, nlp_engine


def _split_jd_required_preferred(text: str) -> tuple[str, str]:
    required_lines: list[str] = []
    preferred_lines: list[str] = []
    bucket = "required"

    for line in text.split("\n"):
        stripped = line.strip()
        lower = stripped.rstrip(":").strip().lower()
        if len(lower) <= 45:
            if any(h in lower for h in PREFERRED_HEADERS):
                bucket = "preferred"
                continue
            if any(h in lower for h in REQUIRED_HEADERS):
                bucket = "required"
                continue
        if bucket == "preferred":
            preferred_lines.append(line)
        else:
            required_lines.append(line)

    return "\n".join(required_lines), "\n".join(preferred_lines)


def _extract_min_experience_years(text: str) -> int | None:
    years = [int(y) for y in YEARS_PATTERN.findall(text)]
    if not years:
        return None
    plausible = [y for y in years if 0 < y <= 20]
    return min(plausible) if plausible else None


def analyze_job_description_text(
    text: str,
    catalog_skills: list[dict[str, Any]],
    *,
    title: str | None = None,
    use_semantic: bool = False,
) -> dict[str, Any]:
    """Deterministically extract required/preferred skills, levels, and weights from a JD."""
    required_text, preferred_text = _split_jd_required_preferred(text)
    req_extracted, nlp_engine = extract_skills_from_text(
        required_text,
        catalog_skills,
        source="text",
        use_semantic=use_semantic,
    )
    req_norms = {item["normalized_name"] for item in req_extracted}

    pref_extracted: list[dict[str, Any]] = []
    if preferred_text.strip():
        remaining_catalog = [s for s in catalog_skills if s["normalized_name"] not in req_norms]
        pref_extracted, _ = extract_skills_from_text(
            preferred_text,
            remaining_catalog,
            source="text",
            use_semantic=use_semantic,
        )

    def _to_requirement(item: dict[str, Any], is_required: bool) -> dict[str, Any]:
        weight = 5 if (is_required and item["occurrences"] >= 2) else (4 if is_required else 2)
        level = item["proficiency_level"]
        if is_required and level == "beginner":
            level = "intermediate"
        return {
            "skill_name": item["skill_name"],
            "normalized_name": item["normalized_name"],
            "category": item["category"],
            "proficiency_level": level,
            "importance_weight": weight,
            "is_required": is_required,
            "evidence": item["evidence"],
        }

    required_skills = [_to_requirement(item, True) for item in req_extracted]
    preferred_skills = [_to_requirement(item, False) for item in pref_extracted]

    categories: dict[str, list[str]] = {}
    for req in required_skills + preferred_skills:
        categories.setdefault(req["category"], []).append(req["skill_name"])

    return {
        "title": title,
        "min_experience_years": _extract_min_experience_years(text),
        "required_skills": required_skills,
        "preferred_skills": preferred_skills,
        "total_skills": len(required_skills) + len(preferred_skills),
        "categories": categories,
        "nlp_engine": nlp_engine,
    }


def merge_profile_and_resume_skills(
    resume_skills: list[dict[str, Any]],
    profile_skill_names: list[str],
    catalog_skills: list[dict[str, Any]],
    assessment_skill_scores: dict[str, float] | None = None,
) -> list[dict[str, Any]]:
    """Merge resume-extracted, profile, and verified assessment skills without duplicates."""
    catalog_by_norm = {s["normalized_name"]: s for s in catalog_skills}
    alias_to_norm = {
        normalize_name(alias): s["normalized_name"]
        for s in catalog_skills
        for alias in s.get("aliases", [])
    }

    def _canonical(raw: str) -> str:
        norm = normalize_name(raw)
        return norm if norm in catalog_by_norm else alias_to_norm.get(norm, norm)

    merged: dict[str, dict[str, Any]] = {}
    for item in resume_skills:
        entry = {**item, "sources": list(item.get("sources") or [item.get("source", "resume")])}
        merged[item["normalized_name"]] = entry

    for raw in profile_skill_names:
        if not raw or not raw.strip():
            continue
        canonical_norm = _canonical(raw)
        if canonical_norm in merged:
            if "profile" not in merged[canonical_norm]["sources"]:
                merged[canonical_norm]["sources"].append("profile")
            merged[canonical_norm]["evidence"] = list(
                dict.fromkeys([*merged[canonical_norm].get("evidence", []), "Listed in user profile skills."])
            )[:4]
            continue
        catalog_entry = catalog_by_norm.get(canonical_norm)
        merged[canonical_norm] = {
            "skill_name": catalog_entry["name"] if catalog_entry else raw.strip(),
            "normalized_name": canonical_norm,
            "category": catalog_entry["category"] if catalog_entry else "Core CS & Soft Skills",
            "match_type": "exact",
            "confidence": 0.9,
            "occurrences": 1,
            "proficiency_level": "intermediate",
            "proficiency_score": 2,
            "proficiency_rationale": "Self-reported on user profile (not verified from resume text).",
            "evidence": ["Listed in user profile skills."],
            "source": "profile",
            "sources": ["profile"],
        }

    # Incorporate verified skill assessment attempts (only skills scoring >= 40% count as demonstrated).
    for raw_skill, pct in (assessment_skill_scores or {}).items():
        if pct < 40.0:
            continue
        canonical_norm = _canonical(raw_skill)
        a_rank = 4 if pct >= 85.0 else (3 if pct >= 65.0 else 2)
        a_level = RANK_TO_PROFICIENCY[a_rank]
        a_evidence = f"Scored {round(pct, 1)}% on skill assessment."
        if canonical_norm in merged:
            entry = merged[canonical_norm]
            if "assessment" not in entry["sources"]:
                entry["sources"].append("assessment")
            if a_evidence not in entry["evidence"]:
                entry["evidence"] = [*entry["evidence"], a_evidence][:4]
            if a_rank > entry["proficiency_score"]:
                entry["proficiency_score"] = a_rank
                entry["proficiency_level"] = a_level
                entry["proficiency_rationale"] = a_evidence
        else:
            catalog_entry = catalog_by_norm.get(canonical_norm)
            merged[canonical_norm] = {
                "skill_name": catalog_entry["name"] if catalog_entry else raw_skill.strip(),
                "normalized_name": canonical_norm,
                "category": catalog_entry["category"] if catalog_entry else "Core CS & Soft Skills",
                "match_type": "exact",
                "confidence": 0.95,
                "occurrences": 1,
                "proficiency_level": a_level,
                "proficiency_score": a_rank,
                "proficiency_rationale": a_evidence,
                "evidence": [a_evidence],
                "source": "assessment",
                "sources": ["assessment"],
            }

    # Set legacy `source` field cleanly from `sources` for full backward compatibility.
    for entry in merged.values():
        srcs = entry["sources"]
        if "resume" in srcs and "profile" in srcs:
            entry["source"] = "both"
        elif "resume" in srcs:
            entry["source"] = "resume"
        elif "profile" in srcs:
            entry["source"] = "profile"
        elif "assessment" in srcs:
            entry["source"] = "assessment"

    result = list(merged.values())
    result.sort(key=lambda s: (-s["proficiency_score"], s["skill_name"].lower()))
    return result
