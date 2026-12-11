"""Sample manuals for the handbook theme: a board group of books and chapters.

The handbook theme maps gnuboard data onto a manual — a board group is the manual, each board in it
a book (its subject "hint · name" gives a small hint and the book name), each board category a part
(in the order of bo_category_list) and each post a chapter. This module builds that structure for
demos and QA; real manuals are written on the boards in the admin.

It only ever touches the group, boards and posts it created (group "manual", tables hb_*) and
refuses to reuse a table name that already belongs to something else.
"""

import hashlib
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone as datetime_timezone

from django.db import transaction
from django.utils import timezone

from gnu_jango.bbs.models import Board, Group, Post
from gnu_jango.bbs.utils import get_next_num
from gnu_jango.notifications.context import suppress_notification_events

from .models import Config
from .handbook_audit_content import (
    AUDIT_BOOK_PARTS,
    AUDIT_BOOK_TABLE,
    AUDIT_BOOK_TITLE,
    AUDIT_LINK_HTML,
    AUDIT_LINK_MARKER,
    AUDIT_LINK_TITLES,
)
from .handbook_commerce_content import (
    COMMERCE_BOOK_PARTS,
    COMMERCE_BOOK_TABLE,
    COMMERCE_BOOK_TITLE,
    COMMERCE_LINK_HTML,
    COMMERCE_LINK_MARKER,
    COMMERCE_LINK_TITLES,
)
from .handbook_content import LEGACY_SAMPLE_MARKER, chapter_body
from .handbook_plugin_content import (
    PLUGIN_BOOK_PARTS,
    PLUGIN_BOOK_TABLE,
    PLUGIN_BOOK_TITLE,
    PLUGIN_LINK_HTML,
    PLUGIN_LINK_MARKER,
    PLUGIN_LINK_TITLES,
)
from .handbook_shop_data_content import (
    SHOP_DATA_BOOK_PARTS,
    SHOP_DATA_BOOK_TABLE,
    SHOP_DATA_BOOK_TITLE,
    SHOP_DATA_LINK_HTML,
    SHOP_DATA_LINK_MARKER,
    SHOP_DATA_LINK_TITLES,
)

GROUP_ID = "manual"
GROUP_SUBJECT = "매뉴얼"
DOCS_GROUP_KEY = "cf_docs_group"


class HandbookSampleError(Exception):
    pass


@dataclass(frozen=True)
class Book:
    table: str
    subject: str
    #: (part, chapter titles). The part is the post category; "" means chapters without one.
    parts: tuple


BOOKS = (
    Book(
        "hb_start",
        "시작하기 · 처음 따라하기",
        (
            ("시작 전", ("이 안내서가 하는 일", "필요한 것")),
            ("따라하기", ("설치하기", "첫 화면 열기", "글 써 보기")),
            ("내 것으로 만들기", ("이름과 색 바꾸기",)),
        ),
    ),
    Book(
        "hb_board",
        "커뮤니티 운영 · 게시판 관리",
        (
            ("시작", ("게시판과 그룹 이해", "게시판 만들기")),
            ("글 관리", ("분류와 메뉴 구성", "글과 댓글 관리")),
            ("안전 운영", ("비밀글과 첨부파일 관리",)),
        ),
    ),
    Book(
        "hb_member",
        "커뮤니티 운영 · 회원과 권한",
        (
            ("계정", ("회원가입과 로그인", "회원 등급과 접근 권한")),
            ("방문자 참여", ("비회원 글쓰기와 댓글",)),
            ("스팸과 보안", ("스팸과 자동등록방지", "계정과 개인정보 보호")),
        ),
    ),
    Book(
        "hb_shop",
        "쇼핑몰 운영 · 상품과 주문",
        (
            ("상품", ("쇼핑몰 설정 시작하기", "상품과 분류 등록하기")),
            ("주문", ("장바구니와 주문 흐름", "배송과 주문 상태 관리")),
            ("결제", ("결제 설정과 테스트", "가상계좌 운영 점검")),
        ),
    ),
    Book(
        "hb_dev",
        "개발과 배포 · 개발자 안내서",
        (
            ("개발 준비", ("개발 환경", "폴더 구조")),
            ("화면 만들기", ("서버 컴포넌트와 클라이언트 컴포넌트", "슬롯 끼우기", "스타일 바꾸기")),
            ("데이터 다루기", ("API 부르기", "게시판 데이터")),
            ("알림과 연동", ("실시간 알림과 WebSocket",)),
        ),
    ),
    Book(
        "hb_deploy",
        "개발과 배포 · 서버에 올리기",
        (
            ("준비", ("서버 요구사항", "환경 변수")),
            ("올리기", ("빌드하기", "정적 파일 올리기", "PythonAnywhere에 올리기")),
            ("막혔을 때", ("자주 만나는 오류", "느린 페이지 찾고 고치기")),
            ("실시간 알림", ("실시간 알림 설정과 운영", "Vercel에서 Redis와 작업자 연결")),
        ),
    ),
    Book(
        "hb_ref",
        "부록 · 용어와 참고",
        (("", ("용어 사전", "단축키", "변경 기록")),),
    ),
    Book(
        "hb_search",
        "검색 운영 · 통합 검색 가이드",
        (
            ("먼저 읽기", ("통합 검색으로 자료 찾기", "색인과 검색 엔진 이해하기")),
            ("설치와 연결", ("통합 검색 처음 설정하기", "Vercel과 PythonAnywhere 검색 적용")),
            ("품질과 보안", ("한국어 분석과 오타 검색 설정", "검색 권한과 비공개 자료 점검", "검색 순위와 클릭 기록 관리")),
            ("개발과 운영", ("통합 검색 API 연결하기", "검색 오류 해결하기", "검색 품질과 속도 점검")),
        ),
    ),
    Book(
        AUDIT_BOOK_TABLE,
        AUDIT_BOOK_TITLE,
        AUDIT_BOOK_PARTS,
    ),
    Book(
        COMMERCE_BOOK_TABLE,
        COMMERCE_BOOK_TITLE,
        COMMERCE_BOOK_PARTS,
    ),
    Book(
        PLUGIN_BOOK_TABLE,
        PLUGIN_BOOK_TITLE,
        PLUGIN_BOOK_PARTS,
    ),
    Book(
        SHOP_DATA_BOOK_TABLE,
        SHOP_DATA_BOOK_TITLE,
        SHOP_DATA_BOOK_PARTS,
    ),
)

# (chapter titles, link html, marker): "see also" links appended once to existing chapters.
LINK_BLOCKS = (
    (AUDIT_LINK_TITLES, AUDIT_LINK_HTML, AUDIT_LINK_MARKER),
    (COMMERCE_LINK_TITLES, COMMERCE_LINK_HTML, COMMERCE_LINK_MARKER),
    (PLUGIN_LINK_TITLES, PLUGIN_LINK_HTML, PLUGIN_LINK_MARKER),
    (SHOP_DATA_LINK_TITLES, SHOP_DATA_LINK_HTML, SHOP_DATA_LINK_MARKER),
)


def _chapter_body(title):
    return chapter_body(title)


# A sample chapter ends with a signature of its own text. A chapter whose text still matches it was
# not edited by anyone, so --update-unedited may replace it with newer sample text; an edit (even a
# reformat by the editor) breaks the match and the chapter is kept.
# Parsed with string methods rather than a regex, so a body ending in a long run of spaces stays cheap.
_SIGN_OPEN = "<!-- hb-sample:"
_SIGN_CLOSE = " -->"
_DIGEST_CHARS = frozenset("0123456789abcdef")
_DIGEST_LENGTH = 16


def _split_signature(content):
    """``(text, digest)`` of signed content; ``(text, None)`` when it carries no signature."""
    text = (content or "").rstrip()
    start = text.rfind(_SIGN_OPEN)
    if start == -1 or not text.endswith(_SIGN_CLOSE):
        return text, None
    digest = text[start + len(_SIGN_OPEN) : -len(_SIGN_CLOSE)]
    if len(digest) != _DIGEST_LENGTH or not _DIGEST_CHARS.issuperset(digest):
        return text, None
    return text[:start].rstrip(), digest


def _digest(text):
    return hashlib.sha256(text.rstrip().encode("utf-8")).hexdigest()[:_DIGEST_LENGTH]


def _unsigned(content):
    return _split_signature(content)[0]


def sign(content):
    """``content`` with a signature of its (unsigned) text at the end."""
    text = _unsigned(content)
    return f"{text}\n<!-- hb-sample:{_digest(text)} -->"


def is_unedited(content):
    """True when ``content`` carries a signature that still matches its text."""
    text, digest = _split_signature(content)
    return digest is not None and digest == _digest(text)


def _link_block(link_html, marker):
    return "\n" + link_html + "\n" + marker


def _without_links(content):
    """The chapter text without the see-also blocks _add_links appends (and without the signature)."""
    text = _unsigned(content)
    for _titles, link_html, marker in LINK_BLOCKS:
        text = text.replace(_link_block(link_html, marker), "")
    return text.rstrip()


def _save_chapter_content(post, content, *, touch=False):
    # Guard every write against an intervening admin edit. Use save() so both search indexes
    # see the change even if the later full rebuild fails.
    current = Post.objects.select_for_update().filter(pk=post.pk, wr_content=post.wr_content).first()
    if current is None:
        return False
    current.wr_content = content
    fields = ["wr_content"]
    if touch:
        current.wr_last = timezone.now()
        fields.append("wr_last")
    current.save(update_fields=fields)
    return True


def _update_unedited(post, report):
    """Bring an untouched sample chapter up to the current sample text; leave an edited one alone."""
    body = _chapter_body(post.wr_subject)
    content = post.wr_content or ""
    if is_unedited(content):
        if _without_links(content) == body.rstrip():
            return
        # The see-also blocks are added back (and the chapter signed again) by _add_links.
        if _save_chapter_content(post, sign(body), touch=True):
            report["updated"] += 1
            return
    elif _split_signature(content)[1] is None and _without_links(content) == body.rstrip():
        # Made before chapters were signed and still the current sample text: sign it, change nothing.
        if _save_chapter_content(post, sign(content)):
            report["signed"] += 1
            return
    report["kept"].append(post.wr_subject)


def _sample_titles():
    return {title for book in BOOKS for _part, titles in book.parts for title in titles}


def _book_table_names():
    return [book.table for book in BOOKS]


def sample_status():
    """Return the stored and expected size of the generated handbook sample."""
    group = Group.objects.filter(gr_id=GROUP_ID).first()
    boards = Board.objects.filter(group=group, bo_table__in=_book_table_names()) if group else Board.objects.none()
    return {
        "books": boards.count(),
        "chapters": Post.objects.filter(board__in=boards).count(),
        "expected_books": len(BOOKS),
        "expected_chapters": sum(len(titles) for book in BOOKS for _part, titles in book.parts),
    }


def _group():
    group = Group.objects.filter(gr_id=GROUP_ID).first()
    return group or Group.objects.create(gr_id=GROUP_ID, gr_subject=GROUP_SUBJECT)


def _check_tables_are_free(group):
    for table in _book_table_names():
        existing = Board.objects.filter(bo_table=table).first()
        if existing and existing.group_id != group.pk:
            raise HandbookSampleError(f"{table} 게시판이 이미 있고 매뉴얼 그룹의 것이 아닙니다.")


def _board(group, order, book):
    categories = "|".join(part for part, _ in book.parts if part)
    values = {
        "group": group,
        "bo_subject": book.subject,
        "bo_mobile_subject": book.subject,
        "bo_order": order,
        "bo_use_category": bool(categories),
        "bo_category_list": categories,
        "bo_list_level": 1,
        "bo_read_level": 1,
        "bo_write_level": 10,
        "bo_reply_level": 10,
        "bo_comment_level": 1,
        "bo_skin": "basic",
        "bo_mobile_skin": "basic",
        "bo_page_rows": 100,
        "bo_mobile_page_rows": 100,
        "bo_use_search": True,
    }
    board = Board.objects.filter(bo_table=book.table).first()
    if board is None:
        return Board.objects.create(bo_table=book.table, **values)
    # The admin "sample data" page runs this on live sites: keep the book name, order and levels an
    # admin may have changed, and only add the parts (categories) that new sample chapters need.
    current = [part for part in (board.bo_category_list or "").split("|") if part]
    missing_parts = [part for part, _ in book.parts if part and part not in current]
    if missing_parts:
        board.bo_category_list = "|".join(current + missing_parts)
        board.bo_use_category = True
        board.save(update_fields=("bo_category_list", "bo_use_category"))
    return board


def _chapters(board, book, created_at, report, *, refresh, refresh_titles, update_unedited, restore_missing):
    existing_posts = list(Post.objects.filter(board=board))
    chapters = [(part, title) for part, titles in book.parts for title in titles]
    sample_titles = {title for _part, title in chapters}
    existing_titles = {post.wr_subject for post in existing_posts}
    missing = [(part, title) for part, title in chapters if title not in existing_titles]
    for post in existing_posts:
        # By default refresh only the old repeated placeholder and keep administrator-authored text.
        # --refresh rewrites every chapter that carries a sample title (an operator's explicit choice,
        # e.g. to fix a factual error in already deployed sample text); other chapters stay untouched.
        # refresh_titles does the same for the named chapters only.
        if post.wr_subject not in sample_titles:
            continue
        stale = not update_unedited and LEGACY_SAMPLE_MARKER in (post.wr_content or "")
        rewrite = refresh or post.wr_subject in refresh_titles
        if stale or rewrite:
            body = sign(_chapter_body(post.wr_subject))
            if post.wr_content != body:
                if _save_chapter_content(post, body, touch=True):
                    report["updated"] += 1
                else:
                    report["kept"].append(post.wr_subject)
        elif update_unedited:
            _update_unedited(post, report)

    if not restore_missing:
        return

    # A new post gets the smallest wr_num so that the newest comes first on a board list. A book is
    # read from its first chapter, so the chapters are written last to first.
    if not existing_posts:
        to_create = [(part, title, None) for part, title in reversed(missing)]
    else:
        # Append missing sample chapters after existing content without reordering edited chapters.
        last_num = max(post.wr_num for post in existing_posts)
        to_create = [(part, title, last_num + index + 1) for index, (part, title) in enumerate(missing)]

    for index, (part, title, wr_num) in enumerate(to_create):
        stamp = created_at - timedelta(minutes=index)
        if wr_num is None:
            wr_num = get_next_num(board_id=board.pk)
        post = Post.objects.create(
            board=board,
            wr_num=wr_num,
            wr_parent=0,
            wr_subject=title,
            wr_content=sign(_chapter_body(title)),
            wr_option="html1",
            ca_name=part,
            wr_name="매뉴얼 편집자",
            wr_datetime=stamp,
            wr_last=stamp,
        )
        Post.objects.filter(pk=post.pk).update(wr_parent=post.pk)
    report["created"] += len(missing)


def _add_links(*, unedited_only):
    """Point key existing chapters at the newer books (audit, commerce, plugins) without replacing their content."""
    added = 0
    for titles, link_html, marker in LINK_BLOCKS:
        posts = Post.objects.filter(
            board__group__gr_id=GROUP_ID, board__bo_table__in=_book_table_names(), wr_subject__in=titles
        )
        for post in posts:
            content = post.wr_content or ""
            if marker in content:
                continue
            unedited = is_unedited(content)
            if unedited_only and not unedited:
                continue
            linked = _unsigned(content) + _link_block(link_html, marker)
            # An untouched chapter stays recognisable as one after the block is added.
            if _save_chapter_content(post, sign(linked) if unedited else linked):
                added += 1
    return added


def _clear_config_cache():
    from . import config as site_config

    site_config.clear()


@transaction.atomic
@suppress_notification_events()
def ensure_samples(*, stable_dates=False, refresh=False, refresh_titles=(), update_unedited=False, restore_missing=None):
    """Create the sample manual (or complete it) and point the theme at it. Safe to run again.

    A rerun keeps board settings and the chosen docs group; refresh=True also rewrites the bodies of
    chapters that carry a sample title, and refresh_titles rewrites only the sample chapters it names.
    update_unedited=True rewrites only the sample chapters nobody edited (their signature still
    matches) and lists the others in chapters_kept. In that mode, missing content is only restored
    by explicit request."""
    refresh_titles = frozenset(refresh_titles)
    unknown = refresh_titles - _sample_titles()
    if unknown:
        raise HandbookSampleError(f"Not a sample chapter title: {', '.join(sorted(unknown))}")
    if restore_missing is None:
        restore_missing = not update_unedited
    group = _group() if restore_missing else Group.objects.filter(gr_id=GROUP_ID).first()
    if restore_missing:
        _check_tables_are_free(group)
    now = (
        datetime(2026, 10, 1, 12, 0, tzinfo=datetime_timezone.utc)
        if stable_dates
        else timezone.now()
    )
    report = {"created": 0, "updated": 0, "signed": 0, "kept": []}
    books = 0
    for order, book in enumerate(BOOKS, start=1):
        board = _board(group, order, book) if restore_missing else (
            Board.objects.filter(group=group, bo_table=book.table).first() if group else None
        )
        if board is None:
            continue
        books += 1
        _chapters(
            board,
            book,
            now,
            report,
            refresh=refresh,
            refresh_titles=refresh_titles,
            update_unedited=update_unedited,
            restore_missing=restore_missing,
        )
    links_added = _add_links(unedited_only=update_unedited) if books else 0
    if restore_missing:
        docs_group, _created = Config.objects.get_or_create(name=DOCS_GROUP_KEY, defaults={"value": GROUP_ID})
        if not (docs_group.value or "").strip():
            # Point the theme at the samples only when no manual group was chosen yet.
            docs_group.value = GROUP_ID
            docs_group.save(update_fields=("value",))
        _clear_config_cache()
    return {
        "group": GROUP_ID,
        "books": books,
        "chapters_created": report["created"],
        "chapters_updated": report["updated"],
        "chapters_signed": report["signed"],
        "chapters_kept": report["kept"],
        "links_added": links_added,
    }


@transaction.atomic
def remove_samples():
    """Delete what ensure_samples made: its posts, boards and group. Nothing else."""
    group = Group.objects.filter(gr_id=GROUP_ID).first()
    removed = {"posts": 0, "boards": 0, "groups": 0}
    if group:
        boards = Board.objects.filter(group=group, bo_table__in=_book_table_names())
        removed["posts"] = Post.objects.filter(board__in=boards).count()
        Post.objects.filter(board__in=boards).delete()
        removed["boards"] = boards.count()
        boards.delete()
        if not Board.objects.filter(group=group).exists():
            group.delete()
            removed["groups"] = 1
    Config.objects.filter(name=DOCS_GROUP_KEY, value=GROUP_ID).delete()
    _clear_config_cache()
    return removed
