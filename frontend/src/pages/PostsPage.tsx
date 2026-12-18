import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useDemo, usePosts, useWritePost } from '../api/queries'
import { CommentIcon, HeartIcon, PencilIcon } from '../components/icons'
import { Pending } from '../components/Notice'
import { Button, Empty, ErrorText } from '../components/ui'
import { buttonClass } from '../lib/button'
import { formatAgo } from '../lib/format'

/** 한 번에 보이는 글의 수 */
const PAGE = 5

/** 커뮤니티의 게시글 목록. 다섯 개씩 보이고, 본문은 두 줄까지만 미리 보인다. */
export function PostsPage() {
  const posts = usePosts()
  const { data: demo } = useDemo()
  const [limit, setLimit] = useState(PAGE)
  if (!posts.data || !demo) return <Pending {...posts} />

  return (
    <>
      {posts.data.length === 0 && <Empty title="첫 글을 남겨 보세요" />}
      <ul className="mt-1 grid gap-2">
        {posts.data.slice(0, limit).map(({ id, title, body, created_at, like_count, comment_count }) => (
          <li key={id}>
            <Link to={`/community/posts/${id}`} className="card block px-4 py-3 transition-colors hover:bg-side">
              <h2 className="truncate font-bold">{title}</h2>
              {body && <p className="mt-0.5 line-clamp-2 text-[0.9375rem] text-soft">{body}</p>}
              <p className="mt-1.5 flex items-center gap-3 text-sm text-muted">
                <span className="flex items-center gap-1">
                  <HeartIcon className="size-4" />
                  <span className="sr-only">공감</span>
                  {like_count}
                </span>
                <span className="flex items-center gap-1">
                  <CommentIcon className="size-4" />
                  <span className="sr-only">댓글</span>
                  {comment_count}
                </span>
                <time dateTime={created_at} className="ml-auto">
                  {formatAgo(created_at, demo.now)}
                </time>
              </p>
            </Link>
          </li>
        ))}
      </ul>
      {posts.data.length > limit && (
        <Button tone="sub" onClick={() => setLimit(limit + PAGE)} className="mt-2 w-full bg-white! text-soft">
          글 {posts.data.length - limit}개 더 보기
        </Button>
      )}
      {/* 목록을 내려도 아래 메뉴 바로 위에 남는다. */}
      <div className="pointer-events-none sticky bottom-20 mt-4 flex justify-end">
        <Link
          to="/community/write"
          className={buttonClass('primary', 'pointer-events-auto min-h-12! rounded-full! text-base! shadow-lg')}
        >
          <PencilIcon className="size-5" />
          글쓰기
        </Link>
      </div>
    </>
  )
}

/** 글쓰기 */
export function WritePage() {
  const navigate = useNavigate()
  const write = useWritePost()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    write.mutate(
      { title: title.trim(), body: body.trim() },
      { onSuccess: ({ id }) => navigate(`/community/posts/${id}`, { replace: true }) },
    )
  }

  return (
    <form onSubmit={submit} className="flex grow flex-col pb-5">
      <input
        aria-label="제목"
        required
        maxLength={60}
        placeholder="제목"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        className="min-h-14 border-b border-rule text-xl font-bold outline-0 placeholder:text-muted focus:border-ink"
      />
      <textarea
        aria-label="내용"
        maxLength={1000}
        placeholder="경기 이야기를 나눠 보세요"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        className="min-h-40 grow resize-none py-4 outline-0 placeholder:text-muted"
      />
      <ErrorText error={write.error} />
      <Button type="submit" disabled={!title.trim() || write.isPending} className="w-full">
        올리기
      </Button>
    </form>
  )
}
