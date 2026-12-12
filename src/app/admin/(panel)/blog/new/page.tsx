import { PageHead } from "../../page-head";
import { savePost } from "../actions";
import { PostForm } from "../form";

export default function NewPost() {
  return (
    <>
      <PageHead title="Write an article" back={["/admin/blog", "Blog"]} />
      <PostForm action={savePost.bind(null, null)} />
    </>
  );
}
