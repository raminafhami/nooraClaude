"use client";

import { addCommas } from "persian-tools";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import PostNewProductsTransfer from "@/api/products/postNewProductsTransfer";
import PutProductsQuantity from "@/api/products/putProductsQuantity";
import { Button } from "@/components/ui/button";
import { Loading } from "@/ui/Loader";
import MyModal from "@/ui/Modal/contextlessModal/Modal";

import FindBranch from "../modules/FindBranch";
import { Product } from "../modules/FindProduct";

interface ProductActionProps {
	isShow: boolean;
	setShow: (isShow?: any) => void;
	data: Product;
	getCardData: () => void;
	mode: "+" | "-" | undefined;
}

type Manager = {
	id: string;
	userId: string;
	username: string;
	firstname: string;
	lastname: string;
	fullname: string;
	nationalCode: string;
	phoneNo: string;
	email: string | null;
	branchId: string;
	academics: any[];
	jobs: any[];
};

type CounterChoice = "with" | "without" | undefined;

type FormAttribuiteProps = {
	branchId: {
		id: string;
		name: string;
		title: string;
		type: "group" | "branch" | "personnel";
		manager: Manager;
	};
	startIndex: number;
	mode: string;
	productId: string;
	quantity: number;
	description: string;
	unit: string;
	counterChoice: CounterChoice;
};

export default function ProductAction({
	isShow,
	setShow,
	data,
	getCardData,
	mode,
}: ProductActionProps) {
	const [loading, setLoading] = useState<boolean>(false);
	const [formAttribute, setFormAttribute] = useState<FormAttribuiteProps>();

	const useCounter = formAttribute?.counterChoice === "with";
	const withoutCounter = formAttribute?.counterChoice === "without";

	async function productAction() {
		setLoading(true);
		try {
			if (!formAttribute?.mode || formAttribute.mode === "undefined") {
				toast.warning("لطفا حالت تغییر را مشخص کنید!");
			} else if (!formAttribute?.counterChoice) {
				toast.warning("لطفا با شمارنده یا بدون شمارنده را انتخاب کنید!");
			} else if (!formAttribute?.productId) {
				toast.warning("لطفا نام محصول را وارد کنید!");
			} else if (
				!formAttribute?.quantity ||
				formAttribute.quantity <= 0
			) {
				toast.warning("لطفا مقدار را وارد کنید!");
			} else if (
				useCounter &&
				formAttribute.mode === "+" &&
				(!formAttribute?.startIndex || formAttribute.startIndex <= 0)
			) {
				toast.warning("لطفا شماره شروع را وارد کنید!");
			} else if (
				withoutCounter &&
				!formAttribute?.unit?.trim()
			) {
				toast.warning("لطفا واحد را وارد کنید!");
			} else if (formAttribute?.mode === "-" && !formAttribute?.branchId) {
				toast.warning("لطفا نام شعبه را وارد کنید!");
			} else {
				if (formAttribute?.mode === "-") {
					const response = await PostNewProductsTransfer({
						branchId:
							formAttribute?.branchId.type === "personnel"
								? undefined
								: formAttribute?.branchId.id,
						userId:
							formAttribute?.branchId.type === "personnel"
								? formAttribute?.branchId.id
								: undefined,
						id: formAttribute?.productId,
						qty: +formAttribute?.quantity,
						description: formAttribute.description,
						useCounter: useCounter,
						unit: withoutCounter ? formAttribute.unit : undefined,
					});
					if (response) {
						setTimeout(() => {
							toast.success("با موفقیت انتقال یافت!");
							getCardData();
							setLoading(false);
							setShow(false);
						}, 300);
					}
				} else if (formAttribute?.mode === "+") {
					const response = await PutProductsQuantity(
						useCounter
							? {
									id: formAttribute.productId,
									startIndex: formAttribute.startIndex,
									quantity: +formAttribute.quantity,
									useCounter: true,
								}
							: {
									id: formAttribute.productId,
									quantity: +formAttribute.quantity,
									useCounter: false,
									unit: formAttribute.unit,
								},
					);
					if (response) {
						setTimeout(() => {
							toast.success("با موفقیت ثبت شد!");
							getCardData();
							setLoading(false);
							setShow(false);
						}, 300);
					}
				}
			}
		} catch (error: any) {
			error?.response?.data?.message === "product not exist or out of quantity"
				? toast.error("موجودی کافی نیست!")
				: toast.error("خطایی رخ داد!");
			setLoading(false);
		}
		setLoading(false);
	}

	useEffect(() => {
		if (data) {
			setFormAttribute((prev: any) => ({
				...prev,
				productId: data.id,
			}));
		}
		if (mode) {
			setFormAttribute((prev: any) => ({
				...prev,
				mode: mode,
			}));
		}
	}, [data, mode]);

	const inputClass =
		"group relative mx-[1rem] mb-[1rem] mt-[1rem] w-[300px] text-ellipsis rounded rounded-2xl border-2 border-white bg-white px-2 py-2 pl-[2.8rem] pr-[.5rem] text-[.9rem] placeholder-gray-400 focus:border-blue-500 focus:text-black focus:outline-0";
	const selectClass =
		"group relative mx-[1rem] mb-[1rem] w-[300px] text-ellipsis rounded rounded-2xl border-2 border-white bg-white px-2 py-2 pl-[2.8rem] pr-[2rem] text-[.9rem] placeholder-gray-400 focus:border-blue-500 focus:text-black focus:outline-0";

	return (
		<>
			{
				<MyModal
					size="2xl"
					title="افزودن محصول"
					content={
						<>
							<div className="mt-6 flex flex-col">
								<div className="col-span-9 col-start-1 mb-[1rem] flex flex-col rounded-xl border-x-4 border-gray-200 bg-gray-100 p-1">
									<div className="relative flex flex-col pt-[1rem]">
										<select
											onChange={(event) =>
												setFormAttribute((prev: any) => ({
													...prev,
													mode: event.target.value,
													counterChoice: undefined,
												}))
											}
											defaultValue={"undefined"}
											value={formAttribute?.mode}
											className={selectClass}
										>
											<option value={"undefined"} selected disabled>
												انتخاب
											</option>
											<option value={"+"} selected>
												ورود
											</option>
											<option value={"-"}>خروج</option>
										</select>
									</div>

									{(formAttribute?.mode === "+" ||
										formAttribute?.mode === "-") && (
										<>
											<label className="mx-[1.5rem] mt-[.5rem] select-none">
												با شمارنده یا بدون شمارنده؟
											</label>
											<select
												onChange={(event) =>
													setFormAttribute((prev: any) => ({
														...prev,
														counterChoice: event.target.value as CounterChoice,
													}))
												}
												value={formAttribute?.counterChoice || ""}
												className={selectClass}
											>
												<option value="" disabled>
													انتخاب کنید
												</option>
												<option value="with">با شمارنده</option>
												<option value="without">بدون شمارنده</option>
											</select>
										</>
									)}

									{formAttribute?.counterChoice && (
										<>
											<label className="mx-[1.5rem] mt-[.5rem] select-none">
												تعداد
												{withoutCounter && formAttribute?.unit
													? ` (${formAttribute.unit})`
													: ""}
											</label>
											<input
												onChange={(event) =>
													setFormAttribute((prev: any) => ({
														...prev,
														quantity: event.target.value.replace(
															/[^\d.-]+/g,
															"",
														),
													}))
												}
												value={
													formAttribute?.quantity
														? addCommas(
																+formAttribute.quantity.toLocaleString(),
															)
														: ""
												}
												className={inputClass}
												placeholder={"تعداد"}
											/>

											{useCounter && formAttribute?.mode === "+" && (
												<>
													<label className="mx-[1.5rem] mt-[.5rem] select-none">
														شروع از شماره
													</label>
													<input
														onChange={(event) =>
															setFormAttribute((prev: any) => ({
																...prev,
																startIndex:
																	+event.target.value > 0
																		? +event.target.value
																		: 1,
															}))
														}
														value={formAttribute?.startIndex || ""}
														className={inputClass}
														placeholder={"عدد"}
													/>
												</>
											)}

											{withoutCounter && (
												<>
													<label className="mx-[1.5rem] mt-[.5rem] select-none">
														واحد
													</label>
													<input
														onChange={(event) =>
															setFormAttribute((prev: any) => ({
																...prev,
																unit: event.target.value,
															}))
														}
														value={formAttribute?.unit || ""}
														className={inputClass}
														placeholder={"مثلاً عدد، کیلو، متر"}
													/>
												</>
											)}

											{formAttribute?.mode === "-" && (
												<>
													<label className="mx-[1.5rem] mt-[.5rem] select-none">
														استفاده کننده
													</label>
													<FindBranch
														key={"branchName"}
														setBranch={(value) =>
															setFormAttribute((prev: any) => ({
																...prev,
																branchId: value,
															}))
														}
														branch={formAttribute?.branchId}
													/>

													<label className="mx-[1.5rem] mt-[.5rem] select-none">
														توضیحات
													</label>
													<textarea
														className="group relative mx-[1rem] mb-[1rem] mt-[1rem] text-ellipsis rounded rounded-2xl border-2 border-white bg-white px-2 py-2 pl-[2.8rem] pr-[.5rem] text-[.9rem] placeholder-gray-400 focus:border-blue-500 focus:text-black focus:outline-0"
														value={formAttribute?.description || ""}
														onChange={(event) =>
															setFormAttribute((prev: any) => ({
																...prev,
																description: event.target.value,
															}))
														}
													/>
												</>
											)}
										</>
									)}

									<Button className="m-4" onClick={() => productAction()}>
										{loading ? (
											<Loading className="flex justify-center" size={"sm"} />
										) : (
											"ثبت"
										)}
									</Button>
								</div>
							</div>
						</>
					}
					name="uploadExel"
					onClose={() => setShow(false)}
					show={isShow}
				/>
			}
		</>
	);
}
