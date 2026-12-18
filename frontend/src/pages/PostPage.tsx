import { useState, type ReactNode } from 'react'
import { useParams } from 'react-router'
import { useComment, useDemo, useLikePost, usePost } from '../api/queries'
import type { Comment } from '../api/types'
import { Composer } from '../components/Composer'
import { CloseIcon, HeartIcon } from '../components/icons'
import { Pending } from '../components/Notice'
import { Band } from '../components/ui'
import { formatAgo } from '../lib/format'

/** 게시글 하나와 댓글. 댓글에는 답글을 한 단계까지 단다. */
export function PostPage() {
  const { postId = '' } = useParams()
  const post = usePost(postId)
  const { data: demo } = useDemo()
  const like = useLikePost(postId)
  const comment = useComment(postId)
  const [replyTo, setReplyTo] = useState<Comment>()
  if (!post.data || !demo) return <Pending {...post} />

  const { title, body, created_at, is_liked, like_count, comment_count, comments } = post.data
  const ago = (iso: string) => formatAgo(iso, demo.now)

  return (
    <>
      <p className="text-sm text-muted">익명, {ago(created_at)}</p>
      <h2 className="mt-1 text-xl leading-snug font-bold">{title}</h2>
      {body && <p className="mt-2 whitespace-pre-line">{body}</p>}
      <button
        type="button"
        aria-pressed={is_liked}
        onClick={() => like.mutate(!is_liked)}
        className="mt-4 inline-flex min-h-11 items-center gap-1.5 self-start rounded-full bg-chalk px-4 text-[0.9375rem] font-semibold transition-colors hover:bg-chalk-deep aria-pressed:bg-ink aria-pressed:text-white"
      >
        <HeartIcon className={`size-[1.125rem] ${is_liked ? 'fill-current' : ''}`} />
        공감 {like_count}
      </button>

      <Band />
      <h3 className="text-[0.9375rem] font-semibold text-soft">댓글 {comment_count}</h3>
      <ul className="pb-4">
        {comments.map((item) => (
          <li key={item.id} className="border-rule py-4 not-first:border-t">
            <CommentText author={item.author} body={item.body} time={ago(item.created_at)}>
              <button
                type="button"
                aria-label={`${item.author}에게 답글 달기`}
                onClick={() => setReplyTo(item)}
                className="-my-2 min-h-9 font-semibold text-soft hover:text-ink"
              >
                답글
              </button>
            </CommentText>
            {item.replies.length > 0 && (
              <ul className="mt-3 grid gap-3 border-l-2 border-chalk-deep pl-4">
                {item.replies.map((reply) => (
                  <li key={reply.id}>
                    <CommentText author={reply.author} body={reply.body} time={ago(reply.created_at)} />
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>

      <Composer
        // 답글을 누르면 넣는 칸으로 바로 옮긴다.
        key={replyTo?.id}
        shouldFocus={replyTo !== undefined}
        label={replyTo ? '답글 쓰기' : '댓글 쓰기'}
        isPending={comment.isPending}
        error={comment.error}
        onSend={(text) =>
          comment
            .mutateAsync({ body: text, parent_id: replyTo?.id ?? null })
            .then(() => setReplyTo(undefined))
        }
      >
        {replyTo && (
          <p className="flex items-center justify-between text-sm text-soft">
            {replyTo.author}에게 답글
            <button
              type="button"
              aria-label="답글 그만두기"
              onClick={() => setReplyTo(undefined)}
              className="-mr-2 grid size-9 place-items-center"
            >
              <CloseIcon className="size-4" />
            </button>
          </p>
        )}
      </Composer>
    </>
  )
}

interface CommentTextProps {
  author: string
  body: string
  time: string
  children?: ReactNode
}

function CommentText({ author, body, time, children }: CommentTextProps) {
  return (
    <>
      <p className={`text-sm ${author === '글쓴이' ? 'font-bold' : 'font-semibold text-soft'}`}>{author}</p>
      <p className="text-base">{body}</p>
      <p className="mt-0.5 flex items-center gap-3 text-sm text-muted">
        {time}
        {children}
      </p>
    </>
  )
}
