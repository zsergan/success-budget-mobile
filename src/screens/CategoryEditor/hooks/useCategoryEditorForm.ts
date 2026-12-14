import * as yup from 'yup';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';

import type { CreateCategoryRequest, UpdateCategoryRequest } from '@api/dto';
import type { CategoryModel } from '@api/models';
import { toBackendIcon } from '@api/models';
import { useCreateCategoryMutation, useUpdateCategoryMutation } from '@redux/state/category/api';
import type { CategoryColor } from '@shared/categoryColors';
import { normalizeCategoryColor } from '@shared/categoryColors';
import { AppColor, TransactionType } from '@shared/enums';
import type { IconType } from '@shared/types';
import { CATEGORY_ICON_LIST } from '@shared/icons';
import { useFormSubmitHandler } from '@hooks';

export const NAME_MAX_LENGTH = 20;

interface CategoryEditorFormData {
  name: string;
  transactionType: TransactionType;
  icon: IconType;
  color: CategoryColor;
}

const schema = yup.object().shape({
  name: yup.string().trim().required('Enter a category name').max(NAME_MAX_LENGTH),
  transactionType: yup.mixed<TransactionType>().oneOf(Object.values(TransactionType)).required(),
  icon: yup.mixed<IconType>().oneOf(CATEGORY_ICON_LIST).required(),
  // A preset or an opaque #RRGGBB, sent as the server stores it.
  color: yup
    .mixed<CategoryColor>()
    .test('category-color', 'Pick a colour', (value) => normalizeCategoryColor(value) !== null)
    .transform((value) => normalizeCategoryColor(value) ?? value)
    .required(),
});

interface UseCategoryEditorFormProps {
  // The space the editor was opened in; the category is saved there.
  spaceId: number;
  category?: CategoryModel;
  defaultTransactionType?: TransactionType;
  // Runs even once the screen has gone; the screen decides whether the answer is still its own.
  onSaved: (category: CategoryModel) => void;
}

const useCategoryEditorForm = ({ spaceId, category, defaultTransactionType, onSaved }: UseCategoryEditorFormProps) => {
  const isNewCategory = !category;
  const [createCategory] = useCreateCategoryMutation();
  const [updateCategory] = useUpdateCategoryMutation();

  const {
    control,
    handleSubmit,
    watch,
    reset,
    formState: { isSubmitting, isSubmitSuccessful, isDirty },
  } = useForm({
    resolver: yupResolver(schema),
    defaultValues: {
      name: category?.name ?? '',
      transactionType: category?.transactionType ?? defaultTransactionType ?? TransactionType.EXPENSE,
      icon: category?.icon ?? 'other',
      color: category?.color ?? AppColor.SLATE,
    },
  });

  const { onSubmit, isSubmitDisabled, submitError } = useFormSubmitHandler<CategoryEditorFormData, CategoryModel>({
    handleSubmit,
    formState: { isSubmitting, isSubmitSuccessful },
    onSubmit: async (formData) => {
      if (isNewCategory) {
        const payload: CreateCategoryRequest = {
          name: formData.name.trim(),
          transaction_type: formData.transactionType,
          icon: toBackendIcon(formData.icon),
          color: formData.color,
        };

        return createCategory({ spaceId, data: payload }).unwrap();
      }

      const payload: UpdateCategoryRequest = {
        name: formData.name.trim(),
        icon: toBackendIcon(formData.icon),
        color: formData.color,
      };

      return updateCategory({ spaceId, categoryId: category.id, data: payload }).unwrap();
    },
    onSuccess: onSaved,
    reset,
  });

  return {
    isNewCategory,
    control,
    watch,
    onSubmit,
    isSubmitDisabled,
    isSubmitting,
    // Changes not saved yet; Back asks before it drops them.
    hasChanges: isDirty && !isSubmitSuccessful,
    submitError,
  };
};

export default useCategoryEditorForm;
