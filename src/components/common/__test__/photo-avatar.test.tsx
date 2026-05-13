import React from "react";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import { User } from "lucide-react";
import { PhotoAvatar } from "../photo-avatar";

describe("PhotoAvatar", () => {
  it("blob 없고 name 있으면 initials 를 표시한다", () => {
    renderWithProviders(<PhotoAvatar blob={null} name="김정훈" />);
    // 한글 한 단어 → 첫 두 글자 슬라이스 (toUpperCase 무영향)
    expect(screen.getByText("김정")).toBeInTheDocument();
  });

  it("영문 이름은 첫 단어와 마지막 단어 첫 글자로 initials 를 구성한다", () => {
    renderWithProviders(<PhotoAvatar blob={null} name="John Doe" />);
    expect(screen.getByText("JD")).toBeInTheDocument();
  });

  it("blob 없고 name 도 없으면 fallbackIcon 을 표시한다", () => {
    const { container } = renderWithProviders(
      <PhotoAvatar blob={null} fallbackIcon={User} />
    );
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("blob 없고 name 도 없고 fallbackIcon 도 없으면 비어있다", () => {
    const { container } = renderWithProviders(<PhotoAvatar blob={null} />);
    expect(container.querySelector("svg")).not.toBeInTheDocument();
    expect(container.textContent).toBe("");
  });

  it("showInitials=false 면 fallbackIcon 으로 폴백한다", () => {
    const { container } = renderWithProviders(
      <PhotoAvatar
        blob={null}
        name="김정훈"
        fallbackIcon={User}
        showInitials={false}
      />
    );
    expect(container.querySelector("svg")).toBeInTheDocument();
    expect(screen.queryByText("김정")).not.toBeInTheDocument();
  });

  it("size 가 wrapper 의 width/height 에 px 단위로 반영된다", () => {
    const { container } = renderWithProviders(
      <PhotoAvatar blob={null} name="A" size={48} />
    );
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper.style.width).toBe("48px");
    expect(wrapper.style.height).toBe("48px");
  });
});
